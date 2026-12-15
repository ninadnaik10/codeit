import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.db import get_db, to_out
from app.models import AuthOut, LoginIn, RegisterIn, UserOut
from app.security import create_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def user_out(user: dict[str, Any]) -> dict[str, Any]:
    out = to_out(user)
    out.pop("passwordHash", None)
    return out


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterIn, db: AsyncIOMotorDatabase = Depends(get_db)):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = {
        "_id": uuid.uuid4().hex,
        "name": body.name,
        "email": email,
        "tier": "free",
        "passwordHash": hash_password(body.password),
        "createdAt": datetime.now(UTC),
    }
    try:
        await db.users.insert_one(user)
    except DuplicateKeyError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered") from exc
    return {"token": create_token(user["_id"]), "user": user_out(user)}


@router.post("/login", response_model=AuthOut)
async def login(body: LoginIn, db: AsyncIOMotorDatabase = Depends(get_db)):
    user = await db.users.find_one({"email": body.email.lower()})
    if user is None or not verify_password(body.password, user["passwordHash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return {"token": create_token(user["_id"]), "user": user_out(user)}


@router.get("/me", response_model=UserOut)
async def me(user: dict[str, Any] = Depends(get_current_user)):
    return user_out(user)
