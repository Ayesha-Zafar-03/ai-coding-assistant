import httpx
import uuid
from typing import List, Dict
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance, VectorParams, PointStruct, Filter, FieldCondition, MatchValue
)
from app.core.config import settings


# ── Qdrant client ─────────────────────────────────────────────────────────────
def get_qdrant_client() -> QdrantClient:
    return QdrantClient(host=settings.QDRANT_HOST, port=settings.QDRANT_PORT)


def ensure_collection():
    """Create Qdrant collection if it doesn't exist."""
    client = get_qdrant_client()
    existing = [c.name for c in client.get_collections().collections]
    if settings.QDRANT_COLLECTION not in existing:
        client.create_collection(
            collection_name=settings.QDRANT_COLLECTION,
            vectors_config=VectorParams(
                size=settings.EMBEDDING_DIM,
                distance=Distance.COSINE
            )
        )
        print(f"✅ Qdrant collection '{settings.QDRANT_COLLECTION}' created")
    return client


# ── Embed text via Nomic ──────────────────────────────────────────────────────
async def embed_texts(texts: List[str], task_type: str = "search_document") -> List[List[float]]:
    """Send texts to Nomic Embed API, return list of vectors."""
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            "https://api-atlas.nomic.ai/v1/embedding/text",
            headers={"Authorization": f"Bearer {settings.NOMIC_API_KEY}"},
            json={
                "model": settings.EMBEDDING_MODEL,
                "texts": texts,
                "task_type": task_type
            }
        )
        response.raise_for_status()
        return response.json()["embeddings"]


# ── Embed + store all chunks for a repo ───────────────────────────────────────
async def embed_and_store_chunks(repo_id: str, db):
    """
    Fetch all chunks for repo_id from MongoDB,
    embed them in batches of 32,
    upsert into Qdrant.
    """
    client = ensure_collection()

    # Fetch all chunks that haven't been embedded yet
    chunks = await db.code_chunks.find(
        {"repo_id": repo_id, "embedding_id": None}
    ).to_list(10000)

    if not chunks:
        print(f"⚠️ No chunks found for repo {repo_id}")
        return 0

    print(f"📦 Embedding {len(chunks)} chunks...")

    BATCH_SIZE = 32
    embedded_count = 0

    for i in range(0, len(chunks), BATCH_SIZE):
        batch = chunks[i:i + BATCH_SIZE]
        texts = [c["embedding_text"] for c in batch]

        try:
            vectors = await embed_texts(texts, task_type="search_document")
        except Exception as e:
            print(f"⚠️ Embedding batch {i} failed: {e}")
            continue

        # Build Qdrant points
        points = []
        for chunk, vector in zip(batch, vectors):
            point_id = str(uuid.uuid4())
            points.append(PointStruct(
                id=point_id,
                vector=vector,
                payload={
                    "chunk_id":   chunk["_id"],
                    "repo_id":    chunk["repo_id"],
                    "file_id":    chunk["file_id"],
                    "file_path":  chunk["file_path"],
                    "chunk_type": chunk["chunk_type"],
                    "name":       chunk["name"],
                    "start_line": chunk["start_line"],
                    "language":   chunk["language"],
                }
            ))

            # Update MongoDB chunk with embedding_id
            await db.code_chunks.update_one(
                {"_id": chunk["_id"]},
                {"$set": {"embedding_id": point_id}}
            )

        # Upsert batch to Qdrant
        client.upsert(
            collection_name=settings.QDRANT_COLLECTION,
            points=points
        )

        embedded_count += len(batch)
        print(f"  ✅ Batch {i // BATCH_SIZE + 1}: {embedded_count}/{len(chunks)} embedded")

    print(f"🎉 Done! {embedded_count} chunks stored in Qdrant")
    return embedded_count


# ── Semantic search ───────────────────────────────────────────────────────────
async def semantic_search(query: str, repo_id: str, top_k: int = 6) -> List[Dict]:
    """
    Embed the query and search Qdrant for most relevant chunks.
    Returns list of results with score and payload.
    """
    # Embed the query
    vectors = await embed_texts([query], task_type="search_query")
    query_vector = vectors[0]

    client = get_qdrant_client()

    # Search with repo_id filter
   # Search with repo_id filter
    results = client.query_points(
        collection_name=settings.QDRANT_COLLECTION,
        query=query_vector,
        query_filter=Filter(
            must=[FieldCondition(
                key="repo_id",
                match=MatchValue(value=repo_id)
            )]
        ),
        limit=top_k,
        with_payload=True
    )

    return [
        {
            "score":      round(hit.score, 4),
            "chunk_id":   hit.payload["chunk_id"],
            "file_path":  hit.payload["file_path"],
            "chunk_type": hit.payload["chunk_type"],
            "name":       hit.payload["name"],
            "start_line": hit.payload["start_line"],
            "language":   hit.payload["language"],
        }
        for hit in results.points
    ]