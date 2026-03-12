from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

client: AsyncIOMotorClient = None
db = None

async def connect_db():
    global client, db
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DATABASE_NAME]
    await db.code_chunks.create_index("repo_id")
    await db.code_chunks.create_index("file_id")
    await db.code_files.create_index([("repo_id", 1), ("file_path", 1)])
    await db.chat_sessions.create_index([("repo_id", 1)])
    print("? MongoDB connected")

async def close_db():
    global client
    if client:
        client.close()
        print("?? MongoDB disconnected")

def get_db():
    return db
