from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.db.database import get_db
from app.services.rag.rag_service import explain_chunk, generate_code

router = APIRouter()


class ExplainRequest(BaseModel):
    chunk_id: str


class GenerateRequest(BaseModel):
    description: str
    repo_id: str


@router.post("/explain")
async def explain_code(request: ExplainRequest):
    db = get_db()
    explanation = await explain_chunk(request.chunk_id, db)
    return {"explanation": explanation}


@router.post("/generate")
async def generate_code_endpoint(request: GenerateRequest):
    db = get_db()
    repo = await db.repositories.find_one({"_id": request.repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    code = await generate_code(request.description, request.repo_id, db)
    return {"generated_code": code}