from app.services.embeddings.embedder import semantic_search

async def search_code(query: str, repo_id: str, top_k: int = 6):
    return await semantic_search(query, repo_id, top_k)