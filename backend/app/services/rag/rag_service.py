import httpx
from typing import List, Dict, Optional
from app.core.config import settings
from app.services.embeddings.embedder import semantic_search


async def chat_with_codebase(
    question: str,
    repo_id: str,
    db,
    conversation_history: List[Dict] = []
) -> Dict:
    """
    Full RAG pipeline:
    1. Embed question
    2. Retrieve top-K chunks from Qdrant
    3. Build prompt with context
    4. Call Groq LLM
    5. Return answer with file references
    """

    # If question is too long (e.g. pasted code), skip embedding and go direct to Groq
    if len(question) > 1500:
        answer = await _call_groq([
            {
                "role": "system",
                "content": "You are a senior software engineer and expert code reviewer. Analyze code and provide detailed, actionable suggestions. Use markdown formatting."
            },
            *conversation_history[-6:],
            {
                "role": "user",
                "content": question
            }
        ])
        return {
            "answer": answer,
            "referenced_files": [],
            "chunks_used": 0
        }

    # Step 1 — Retrieve relevant chunks
    search_results = await semantic_search(
        query=question,
        repo_id=repo_id,
        top_k=settings.TOP_K_CHUNKS
    )

    if not search_results:
        return {
            "answer": "I couldn't find relevant code for your question. Make sure the repository is fully indexed.",
            "referenced_files": [],
            "chunks_used": 0
        }

    # Step 2 — Fetch full chunk content from MongoDB
    chunk_ids = [r["chunk_id"] for r in search_results]
    chunks = await db.code_chunks.find(
        {"_id": {"$in": chunk_ids}}
    ).to_list(20)

    # Build chunk lookup
    chunk_map = {c["_id"]: c for c in chunks}

    # Step 3 — Build context block
    context_parts = []
    referenced_files = []

    for result in search_results:
        chunk = chunk_map.get(result["chunk_id"])
        if not chunk:
            continue

        context_parts.append(
            f"### File: {chunk['file_path']} | "
            f"{chunk['chunk_type'].title()}: {chunk['name']} "
            f"(line {chunk['start_line']})\n"
            f"```{chunk['language']}\n{chunk['raw_code']}\n```"
        )

        if chunk["file_path"] not in referenced_files:
            referenced_files.append(chunk["file_path"])

    context = "\n\n".join(context_parts)

    # Step 4 — Build messages for Groq
    system_prompt = """You are a senior software engineer and expert code reviewer.
You are analyzing a codebase and answering developer questions.

Rules:
- Always cite the specific file and function name in your answer
- Be concise but thorough
- If you see a bug or issue, mention it
- Use markdown formatting for code snippets
- Always reference line numbers when possible"""

    messages = [{"role": "system", "content": system_prompt}]

    # Add conversation history (last 6 turns)
    for turn in conversation_history[-6:]:
        messages.append(turn)

    # Add current question with context
    messages.append({
        "role": "user",
        "content": f"""Here is relevant code from the repository:

{context}

---

Question: {question}"""
    })

    # Step 5 — Call Groq
    answer = await _call_groq(messages)

    return {
        "answer": answer,
        "referenced_files": referenced_files,
        "chunks_used": len(context_parts)
    }


async def explain_chunk(chunk_id: str, db) -> str:
    """Explain a specific code chunk."""
    chunk = await db.code_chunks.find_one({"_id": chunk_id})
    if not chunk:
        return "Chunk not found."

    messages = [
        {
            "role": "system",
            "content": "You are a senior software engineer. Explain code clearly and concisely."
        },
        {
            "role": "user",
            "content": f"""Explain this {chunk['language']} {chunk['chunk_type']}:

File: {chunk['file_path']}
Name: {chunk['name']}
```{chunk['language']}
{chunk['raw_code']}
```

Explain:
1. What it does
2. Parameters and return value
3. Any important side effects or edge cases"""
        }
    ]

    return await _call_groq(messages)


async def generate_code(description: str, repo_id: str, db) -> str:
    """Generate new code consistent with the codebase style."""
    # Get context from semantic search
    search_results = await semantic_search(
        query=description,
        repo_id=repo_id,
        top_k=4
    )

    context = ""
    if search_results:
        chunk_ids = [r["chunk_id"] for r in search_results]
        chunks = await db.code_chunks.find(
            {"_id": {"$in": chunk_ids}}
        ).to_list(10)

        context_parts = []
        for chunk in chunks:
            context_parts.append(
                f"### {chunk['file_path']} — {chunk['name']}\n"
                f"```{chunk['language']}\n{chunk['raw_code']}\n```"
            )
        context = "\n\n".join(context_parts)

    messages = [
        {
            "role": "system",
            "content": "You are a senior software engineer. Generate clean, production-ready code that matches the style of the existing codebase."
        },
        {
            "role": "user",
            "content": f"""Generate code for: {description}

Here are examples from the existing codebase to match the style:

{context}

Requirements:
- Match the coding style of the examples
- Include proper error handling
- Add docstring or comments
- Keep it concise"""
        }
    ]

    return await _call_groq(messages)


# ── Groq API call ─────────────────────────────────────────────────────────────
async def _call_groq(messages: List[Dict]) -> str:
    import asyncio
    for attempt in range(3):
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": settings.GROQ_MODEL,
                    "messages": messages,
                    "temperature": 0.2,
                    "max_tokens": 2048
                }
            )
            if response.status_code == 429:
                wait = 2 ** attempt  # 1s, 2s, 4s
                await asyncio.sleep(wait)
                continue
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]
    raise Exception("Groq rate limit exceeded. Please wait a moment and try again.")