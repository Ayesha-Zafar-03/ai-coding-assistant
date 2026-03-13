from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import uuid
from app.services.rag.rag_service import chat_with_codebase
from app.db.database import get_db

router = APIRouter()

# Simple in-memory session store
sessions = {}

class ChatRequest(BaseModel):
    repo_id: str
    message: str
    session_id: Optional[str] = None

@router.post("/message")
async def chat_message(req: ChatRequest):
    try:
        db = get_db()

        # Get or create session
        session_id = req.session_id or str(uuid.uuid4())
        history = sessions.get(session_id, [])

        result = await chat_with_codebase(
            question=req.message,
            repo_id=req.repo_id,
            db=db,
            conversation_history=history
        )

        # Update history
        history.append({"role": "user",      "content": req.message})
        history.append({"role": "assistant", "content": result["answer"]})
        sessions[session_id] = history[-12:]  # keep last 6 turns

        return {
            "answer":           result["answer"],
            "referenced_files": result["referenced_files"],
            "session_id":       session_id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))