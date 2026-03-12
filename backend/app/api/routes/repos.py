import uuid
import zipfile
import tempfile
import os
from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, HTTPException, File, UploadFile
from app.db.database import get_db
from app.schemas.schemas import RepoIngestRequest, RepoResponse, RepoStatusResponse
from app.services.ingestion.ingestion_service import ingest_repository, ingest_from_path
from app.services.embeddings.embedder import embed_and_store_chunks

router = APIRouter()


@router.post("/ingest", response_model=RepoResponse)
async def ingest_repo(request: RepoIngestRequest, background_tasks: BackgroundTasks):
    db = get_db()
    name = request.name or request.github_url.rstrip("/").split("/")[-1]
    repo_id = str(uuid.uuid4())
    repo_doc = {
        "_id": repo_id,
        "name": name,
        "github_url": request.github_url,
        "status": "pending",
        "error_msg": None,
        "file_count": 0,
        "chunk_count": 0,
        "language_stats": {},
        "created_at": datetime.utcnow()
    }
    await db.repositories.insert_one(repo_doc)
    background_tasks.add_task(ingest_repository, repo_id, request.github_url)
    return RepoResponse(
        id=repo_id,
        name=name,
        github_url=request.github_url,
        status="pending",
        file_count=0,
        chunk_count=0
    )


@router.post("/upload", response_model=RepoResponse)
async def upload_zip(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    db = get_db()

    if not file.filename.endswith('.zip'):
        raise HTTPException(status_code=400, detail="Only ZIP files allowed")

    # Save ZIP to temp directory
    tmp_dir = tempfile.mkdtemp(prefix="zip_")
    zip_path = os.path.join(tmp_dir, file.filename)

    with open(zip_path, "wb") as f:
        content = await file.read()
        f.write(content)

    # Extract ZIP
    extract_path = os.path.join(tmp_dir, "repo")
    os.makedirs(extract_path, exist_ok=True)
    with zipfile.ZipFile(zip_path, 'r') as z:
        z.extractall(extract_path)

    # Create repo doc
    repo_id = str(uuid.uuid4())
    name = file.filename.replace('.zip', '')
    repo_doc = {
        "_id": repo_id,
        "name": name,
        "github_url": f"zip://{file.filename}",
        "status": "pending",
        "error_msg": None,
        "file_count": 0,
        "chunk_count": 0,
        "language_stats": {},
        "created_at": datetime.utcnow()
    }
    await db.repositories.insert_one(repo_doc)
    background_tasks.add_task(ingest_from_path, repo_id, extract_path)

    return RepoResponse(
        id=repo_id,
        name=name,
        github_url=f"zip://{file.filename}",
        status="pending",
        file_count=0,
        chunk_count=0
    )


@router.get("/{repo_id}/status", response_model=RepoStatusResponse)
async def get_repo_status(repo_id: str):
    db = get_db()
    repo = await db.repositories.find_one({"_id": repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    messages = {
        "pending":   "Waiting to start...",
        "cloning":   "Cloning repository...",
        "parsing":   "Scanning and parsing files...",
        "embedding": "Generating embeddings...",
        "ready":     f"Ready - {repo['file_count']} files indexed",
        "failed":    f"Failed: {repo.get('error_msg', 'Unknown error')}",
    }
    return RepoStatusResponse(
        id=repo_id,
        status=repo["status"],
        file_count=repo["file_count"],
        chunk_count=repo["chunk_count"],
        error_msg=repo.get("error_msg"),
        progress_message=messages.get(repo["status"], "")
    )


@router.get("/")
async def list_repos():
    db = get_db()
    repos = await db.repositories.find().to_list(100)
    for repo in repos:
        repo["id"] = repo.pop("_id")
    return repos


@router.delete("/{repo_id}")
async def delete_repo(repo_id: str):
    db = get_db()
    repo = await db.repositories.find_one({"_id": repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    await db.repositories.delete_one({"_id": repo_id})
    await db.code_files.delete_many({"repo_id": repo_id})
    await db.code_chunks.delete_many({"repo_id": repo_id})
    return {"message": "Repository deleted"}


@router.post("/{repo_id}/embed")
async def embed_repo(repo_id: str, background_tasks: BackgroundTasks):
    db = get_db()
    repo = await db.repositories.find_one({"_id": repo_id})
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    background_tasks.add_task(embed_and_store_chunks, repo_id, db)
    return {"message": "Embedding started", "repo_id": repo_id}
@router.get("/{repo_id}/file")
async def get_file_content(repo_id: str, file_path: str):
    db = get_db()
    file = await db.code_files.find_one({
        "repo_id": repo_id,
        "file_path": file_path
    })
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    return {
        "file_path": file["file_path"],
        "language": file.get("language", ""),
        "content": file.get("raw_content", ""),
        "line_count": file.get("line_count", 0)
    }