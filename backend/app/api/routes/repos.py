import uuid
import zipfile
import tempfile
import re
import os
from datetime import datetime
from typing import Optional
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

    tmp_dir = tempfile.mkdtemp(prefix="zip_")
    zip_path = os.path.join(tmp_dir, file.filename)

    with open(zip_path, "wb") as f:
        content = await file.read()
        f.write(content)

    extract_path = os.path.join(tmp_dir, "repo")
    os.makedirs(extract_path, exist_ok=True)
    with zipfile.ZipFile(zip_path, 'r') as z:
        z.extractall(extract_path)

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


@router.get("/")
async def list_repos():
    db = get_db()
    repos = await db.repositories.find().to_list(100)
    for repo in repos:
        repo["id"] = repo.pop("_id")
    return repos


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
        "language":  file.get("language", ""),
        "content":   file.get("raw_content", ""),
        "line_count": file.get("line_count", 0)
    }


@router.get("/{repo_id}/graph")
async def get_dependency_graph(repo_id: str):
    db = get_db()

    files = await db.code_files.find({"repo_id": repo_id}).to_list(length=2000)

    if not files:
        raise HTTPException(status_code=404, detail="No files found for this repo")

    path_map = {}
    for f in files:
        path = f.get("file_path", "")
        stem = path.split("/")[-1].rsplit(".", 1)[0]
        path_map[stem] = path
        path_map[path] = path

    nodes = []
    edges = []
    seen_edges = set()

    for f in files:
        path = f.get("file_path", "")
        if not path:
            continue

        nodes.append({"id": path, "label": path.split("/")[-1]})

        raw = f.get("raw_content", "") or ""
        imports = extract_imports(raw, path)

        for imp in imports:
            target = resolve_import(imp, path, path_map, files)
            if target and target != path:
                edge_key = f"{path}-->{target}"
                if edge_key not in seen_edges:
                    seen_edges.add(edge_key)
                    edges.append({"source": path, "target": target})

    return {
        "nodes": nodes,
        "edges": edges,
        "node_count": len(nodes),
        "edge_count": len(edges)
    }


# ── Helpers ───────────────────────────────────────────────────────────────────

def extract_imports(content: str, file_path: str) -> list:
    imports = []

    if file_path.endswith(".py"):
        for m in re.finditer(
            r'^(?:from\s+([\w.]+)\s+import|import\s+([\w.,\s]+))',
            content, re.MULTILINE
        ):
            raw = m.group(1) or m.group(2)
            if raw:
                for part in raw.split(","):
                    part = part.strip().split(" ")[0]
                    if part:
                        imports.append(part.strip())

    elif file_path.endswith((".js", ".jsx", ".ts", ".tsx")):
        for m in re.finditer(
            r'''(?:import\s+.*?\s+from\s+|require\s*\(\s*)['"]([^'"]+)['"]''',
            content
        ):
            imports.append(m.group(1))

    return imports


def resolve_import(imp: str, source_path: str, path_map: dict, all_files: list) -> Optional[str]:
    all_paths = [f.get("file_path", "") for f in all_files]

    # ── Python dotted imports e.g. "app.core.config" ──────────────────────────
    if "." in imp and not imp.startswith("."):
        as_path = imp.replace(".", "/")
        for ext in [".py", "/__init__.py"]:
            for p in all_paths:
                if p.endswith(as_path + ext) or p.endswith("/" + as_path + ext):
                    return p
        # Fallback: match just the last segment
        last = imp.split(".")[-1]
        for p in all_paths:
            if p.endswith(f"/{last}.py") or p.endswith(f"/{last}/__init__.py"):
                return p

    # ── Relative JS/TS imports e.g. "./utils" or "../components/Button" ───────
    if imp.startswith("."):
        source_dir = "/".join(source_path.split("/")[:-1])
        parts = (source_dir + "/" + imp).split("/")
        resolved = []
        for p in parts:
            if p == "..":
                if resolved:
                    resolved.pop()
            elif p != ".":
                resolved.append(p)
        base = "/".join(resolved)
        for ext in ["", ".py", ".js", ".jsx", ".ts", ".tsx",
                    "/index.js", "/index.ts", "/index.jsx", "/index.tsx"]:
            if (base + ext) in all_paths:
                return base + ext
        return None

    # ── Direct match ───────────────────────────────────────────────────────────
    if imp in path_map:
        return path_map[imp]

    # ── Short stem match e.g. "config" → "project/app/config.py" ─────────────
    short = imp.split("/")[-1]
    matches = [
        p for p in all_paths
        if p.split("/")[-1].rsplit(".", 1)[0] == short
    ]

    if len(matches) == 1:
        return matches[0]

    if len(matches) > 1:
        source_dir = "/".join(source_path.split("/")[:-1])
        for m in matches:
            if "/".join(m.split("/")[:-1]) == source_dir:
                return m
        return matches[0]

    return None
# ── Add this endpoint to repos.py (after the /file endpoint) ─────────────────
# Place it before the /graph endpoint

@router.get("/{repo_id}/files")
async def list_repo_files(repo_id: str):
    """Return a flat list of all file paths indexed for this repo."""
    db = get_db()
    files = await db.code_files.find(
        {"repo_id": repo_id},
        {"file_path": 1, "language": 1, "line_count": 1}
    ).to_list(length=5000)

    if not files:
        raise HTTPException(status_code=404, detail="No files found for this repo")

    return {
        "repo_id": repo_id,
        "files": [f["file_path"] for f in files],
        "count": len(files)
    }