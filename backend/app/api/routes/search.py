from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.embeddings.embedder import semantic_search
from app.db.database import get_db

router = APIRouter()


class SearchRequest(BaseModel):
    query: str
    repo_id: str
    top_k: int = 6


@router.post("/semantic")
async def search_code(request: SearchRequest):
    db = get_db()

    # Check repo exists
    repo = await db.repositories.find_one({"_id": request.repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    if repo["status"] != "ready":
        raise HTTPException(status_code=400, detail=f"Repository not ready yet: {repo['status']}")

    results = await semantic_search(
        query=request.query,
        repo_id=request.repo_id,
        top_k=request.top_k
    )

    return {
        "query": request.query,
        "repo_id": request.repo_id,
        "results": results,
        "total": len(results)
    }