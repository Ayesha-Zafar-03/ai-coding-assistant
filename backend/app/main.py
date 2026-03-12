from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.db.database import connect_db, close_db
from app.api.routes import repos
from app.api.routes import search
from app.api.routes import chat, code


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()

app = FastAPI(
    title="AI Coding Assistant",
    description="Mini Copilot - semantic code search and AI chat",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(repos.router, prefix="/api/repos", tags=["Repositories"])
app.include_router(search.router, prefix="/api/search", tags=["Search"])
app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])
app.include_router(code.router, prefix="/api/code", tags=["Code"])

@app.get("/")
async def root():
    return {"message": "AI Coding Assistant API is running"}

@app.get("/health")
async def health():
    return {"status": "ok", "app": settings.APP_NAME}