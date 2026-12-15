from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import get_settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(get_settings().MONGODB_URL)
    return _client


def get_db() -> AsyncIOMotorDatabase:
    return get_client()[get_settings().MONGODB_DB]


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    await db.users.create_index("email", unique=True)
    await db.problems.create_index("groupId")
    await db.tests.create_index("groupId")
    await db.submissions.create_index([("userId", 1), ("problemId", 1)])
    await db.submissions.create_index("testId")


def to_out(doc: dict[str, Any]) -> dict[str, Any]:
    out = dict(doc)
    out["id"] = out.pop("_id")
    return out
