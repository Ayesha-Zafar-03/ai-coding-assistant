from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.search_service import search_code

router = APIRouter()

class SearchRequest(BaseModel):
    query: str
    repo_id: str
    top_k: int = 6

@router.post("/semantic")
async def semantic_search(req: SearchRequest):
    try:
        results = await search_code(req.query, req.repo_id, req.top_k)
        return {"results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))