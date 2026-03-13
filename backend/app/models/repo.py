from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from bson import ObjectId


class Repository(BaseModel):
    id: Optional[str] = None
    name: str
    github_url: str
    status: str = "pending"   # pending | cloning | parsing | embedding | ready | failed
    error_msg: Optional[str] = None
    file_count: int = 0
    chunk_count: int = 0
    language_stats: dict = {}
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        arbitrary_types_allowed = True
