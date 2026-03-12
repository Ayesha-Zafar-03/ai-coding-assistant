import httpx, os
from dotenv import load_dotenv
load_dotenv()

# Test Groq
print("Testing Groq...")
r = httpx.post(
    "https://api.groq.com/openai/v1/chat/completions",
    headers={"Authorization": "Bearer " + os.getenv("GROQ_API_KEY", "")},
    json={
        "model": "llama-3.3-70b-versatile",
        "messages": [{"role": "user", "content": "Say hello in one word."}],
        "max_tokens": 10
    }
)
print("Groq OK:", r.json()["choices"][0]["message"]["content"])

# Test Nomic
print("Testing Nomic...")
r = httpx.post(
    "https://api-atlas.nomic.ai/v1/embedding/text",
    headers={"Authorization": "Bearer " + os.getenv("NOMIC_API_KEY", "")},
    json={
        "model": "nomic-embed-text-v1.5",
        "texts": ["def login(): pass"],
        "task_type": "search_document"
    }
)
dims = len(r.json()["embeddings"][0])
print("Nomic OK:", dims, "dimensions")
