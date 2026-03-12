import os
import shutil
import tempfile
import subprocess
import uuid
from datetime import datetime
from app.db.database import get_db
from app.core.config import settings
from app.services.ast_parser.parser import parse_file


async def ingest_repository(repo_id: str, github_url: str):
    db = get_db()
    tmp_dir = None

    try:
        # Step 1 — Clone
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {"status": "cloning"}}
        )

        tmp_dir = tempfile.mkdtemp(prefix="repo_")
        clone_path = os.path.join(tmp_dir, "repo")

        result = subprocess.run(
            ["git", "clone", "--depth=1", github_url, clone_path],
            capture_output=True, text=True, timeout=120
        )

        if result.returncode != 0:
            raise Exception(f"Git clone failed: {result.stderr}")

        print(f"✅ Cloned {github_url}")

        # Step 2 — Scan files
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {"status": "parsing"}}
        )

        files = _scan_files(clone_path)
        print(f"📁 Found {len(files)} files")

        # Step 3 — Store files + parse chunks
        language_stats = {}
        file_docs = []
        all_chunks = []

        for file_path, language in files:
            try:
                rel_path = os.path.relpath(file_path, clone_path).replace("\\", "/")
                content = open(file_path, encoding="utf-8", errors="ignore").read()
                file_size = os.path.getsize(file_path)
                line_count = content.count("\n") + 1

                file_id = str(uuid.uuid4())
                file_doc = {
                    "_id": file_id,
                    "repo_id": repo_id,
                    "file_path": rel_path,
                    "language": language,
                    "raw_content": content,
                    "file_size": file_size,
                    "line_count": line_count,
                    "created_at": datetime.utcnow()
                }
                file_docs.append(file_doc)
                language_stats[language] = language_stats.get(language, 0) + 1

                # Parse into chunks
                chunks = parse_file(rel_path, language, content)
                for chunk in chunks:
                    chunk["_id"] = str(uuid.uuid4())
                    chunk["file_id"] = file_id
                    chunk["repo_id"] = repo_id
                    chunk["created_at"] = datetime.utcnow()
                    # Build embedding text
                    chunk["embedding_text"] = (
                        f"Name: {chunk['name']}\n"
                        f"Parameters: {', '.join(chunk['parameters'])}\n"
                        f"Description: {chunk['docstring']}\n"
                        f"{chunk['raw_code']}"
                    )[:2000]
                    chunk["embedding_id"] = None
                    all_chunks.append(chunk)

            except Exception as e:
                print(f"⚠️ Skipping {file_path}: {e}")
                continue

        # Insert to MongoDB
        if file_docs:
            await db.code_files.insert_many(file_docs)
        if all_chunks:
            await db.code_chunks.insert_many(all_chunks)

        # Update repo status
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {
                "status": "ready",
                "file_count": len(file_docs),
                "chunk_count": len(all_chunks),
                "language_stats": language_stats
            }}
        )

        print(f"✅ Repo {repo_id} ingested: {len(file_docs)} files, {len(all_chunks)} chunks")

    except Exception as e:
        print(f"❌ Ingestion failed: {e}")
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {"status": "failed", "error_msg": str(e)}}
        )

    finally:
        if tmp_dir and os.path.exists(tmp_dir):
            shutil.rmtree(tmp_dir, ignore_errors=True)
async def ingest_from_path(repo_id: str, path: str):
    """Ingest from already extracted local path (used for ZIP uploads)."""
    db = get_db()
    try:
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {"status": "parsing"}}
        )

        files = _scan_files(path)
        print(f"📁 Found {len(files)} files in ZIP")

        language_stats = {}
        file_docs = []
        all_chunks = []

        for file_path, language in files:
            try:
                rel_path = os.path.relpath(file_path, path).replace("\\", "/")
                content = open(file_path, encoding="utf-8", errors="ignore").read()
                file_id = str(uuid.uuid4())
                file_doc = {
                    "_id": file_id,
                    "repo_id": repo_id,
                    "file_path": rel_path,
                    "language": language,
                    "raw_content": content,
                    "file_size": os.path.getsize(file_path),
                    "line_count": content.count("\n") + 1,
                    "created_at": datetime.utcnow()
                }
                file_docs.append(file_doc)
                language_stats[language] = language_stats.get(language, 0) + 1

                chunks = parse_file(rel_path, language, content)
                for chunk in chunks:
                    chunk["_id"] = str(uuid.uuid4())
                    chunk["file_id"] = file_id
                    chunk["repo_id"] = repo_id
                    chunk["created_at"] = datetime.utcnow()
                    chunk["embedding_text"] = (
                        f"Name: {chunk['name']}\n"
                        f"Parameters: {', '.join(chunk['parameters'])}\n"
                        f"Description: {chunk['docstring']}\n"
                        f"{chunk['raw_code']}"
                    )[:2000]
                    chunk["embedding_id"] = None
                    all_chunks.append(chunk)
            except Exception as e:
                continue

        if file_docs:
            await db.code_files.insert_many(file_docs)
        if all_chunks:
            await db.code_chunks.insert_many(all_chunks)

        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {
                "status": "ready",
                "file_count": len(file_docs),
                "chunk_count": len(all_chunks),
                "language_stats": language_stats
            }}
        )
        print(f"✅ ZIP repo {repo_id} ingested: {len(file_docs)} files, {len(all_chunks)} chunks")

    except Exception as e:
        await db.repositories.update_one(
            {"_id": repo_id},
            {"$set": {"status": "failed", "error_msg": str(e)}}
        )

def _scan_files(clone_path: str):
    EXTENSION_MAP = {
        ".py": "python",
        ".js": "javascript",
        ".jsx": "javascript",
        ".ts": "typescript",
        ".tsx": "typescript",
        ".go": "go",
        ".java": "java",
    }

    results = []
    for root, dirs, files in os.walk(clone_path):
        dirs[:] = [
            d for d in dirs
            if d not in settings.IGNORE_DIRS and not d.startswith(".")
        ]
        for filename in files:
            ext = os.path.splitext(filename)[1].lower()
            if ext not in EXTENSION_MAP:
                continue
            abs_path = os.path.join(root, filename)
            if os.path.getsize(abs_path) / 1024 > 500:
                continue
            results.append((abs_path, EXTENSION_MAP[ext]))

    return results