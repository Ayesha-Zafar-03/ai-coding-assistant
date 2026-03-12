
from pydantic import BaseModel
from typing import Optional


class RepoIngestRequest(BaseModel):
    github_url: str
    name: Optional[str] = None


class RepoResponse(BaseModel):
    id: str
    name: str
    github_url: str
    status: str
    error_msg: Optional[str] = None
    file_count: int
    chunk_count: int


class RepoStatusResponse(BaseModel):
    id: str
    status: str
    file_count: int
    chunk_count: int
    error_msg: Optional[str] = None
    progress_message: str