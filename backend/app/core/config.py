from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    APP_NAME: str = "AI Coding Assistant"
    DEBUG: bool = True
    ALLOWED_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173"]

    MONGODB_URL: str = "mongodb://localhost:27017"
    DATABASE_NAME: str = "ai_coding_assistant"

    QDRANT_HOST: str = "localhost"
    QDRANT_PORT: int = 6333
    QDRANT_COLLECTION: str = "code_chunks"

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    NOMIC_API_KEY: str = ""
    EMBEDDING_MODEL: str = "nomic-embed-text-v1.5"
    EMBEDDING_DIM: int = 768

    REDIS_URL: str = "redis://localhost:6379"

    SUPPORTED_EXTENSIONS: List[str] = [".py", ".js", ".ts", ".jsx", ".tsx", ".go", ".java"]
    IGNORE_DIRS: List[str] = ["node_modules", ".git", "build", "dist", "__pycache__", ".venv", "venv"]
    TOP_K_CHUNKS: int = 6

    class Config:
        env_file = ".env"

settings = Settings()
