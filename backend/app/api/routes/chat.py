import uuid
from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from app.db.database import get_db
from app.services.rag.rag_service import chat_with_codebase

router = APIRouter()


class ChatRequest(BaseModel):
    repo_id: str
    message: str
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    session_id: str
    message: str
    answer: str
    referenced_files: List[str]
    chunks_used: int


@router.post("/message", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    db = get_db()

    # Check repo is ready
    repo = await db.repositories.find_one({"_id": request.repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    if repo["status"] != "ready":
        raise HTTPException(status_code=400, detail=f"Repository not ready: {repo['status']}")

    # Get or create session
    session_id = request.session_id
    conversation_history = []

    if session_id:
        session = await db.chat_sessions.find_one({"_id": session_id})
        if session:
            conversation_history = session.get("messages", [])
    else:
        session_id = str(uuid.uuid4())
        await db.chat_sessions.insert_one({
            "_id": session_id,
            "repo_id": request.repo_id,
            "title": request.message[:60],
            "messages": [],
            "created_at": datetime.utcnow()
        })

    # Run RAG pipeline
    result = await chat_with_codebase(
        question=request.message,
        repo_id=request.repo_id,
        db=db,
        conversation_history=conversation_history
    )

    # Save messages to MongoDB
    new_messages = [
        {"role": "user",      "content": request.message},
        {"role": "assistant", "content": result["answer"]}
    ]

    await db.chat_sessions.update_one(
        {"_id": session_id},
        {"$push": {"messages": {"$each": new_messages}},
         "$set":  {"updated_at": datetime.utcnow()}}
    )

    return ChatResponse(
        session_id=session_id,
        message=request.message,
        answer=result["answer"],
        referenced_files=result["referenced_files"],
        chunks_used=result["chunks_used"]
    )


@router.get("/sessions/{repo_id}")
async def get_sessions(repo_id: str):
    db = get_db()
    sessions = await db.chat_sessions.find(
        {"repo_id": repo_id}
    ).to_list(50)
    for s in sessions:
        s["id"] = s.pop("_id")
        s.pop("messages", None)
    return sessions


@router.get("/sessions/{session_id}/messages")
async def get_messages(session_id: str):
    db = get_db()
    session = await db.chat_sessions.find_one({"_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session.get("messages", [])