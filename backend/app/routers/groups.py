import secrets
import string
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.access import get_group_or_404, group_role, problem_out, require_group_role
from app.db import get_db, to_out
from app.models import GroupIn, GroupOut, GroupsOut, GroupWithRole, ProblemOut, UserOut
from app.routers.auth import user_out
from app.security import get_current_user

router = APIRouter(prefix="/groups", tags=["groups"])

_ALPHABET = string.ascii_lowercase + string.digits


def new_group_code() -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(8))


@router.get("", response_model=GroupsOut)
async def my_groups(
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    uid = user["_id"]
    admin = await db.groups.find({"adminId": uid}).to_list(None)
    member = await db.groups.find({"memberIds": uid, "adminId": {"$ne": uid}}).to_list(None)
    return {"admin": [to_out(g) for g in admin], "member": [to_out(g) for g in member]}


@router.post("", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
async def create_group(
    body: GroupIn,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    for _ in range(10):
        code = new_group_code()
        if await db.groups.find_one({"_id": code}) is None:
            break
    else:
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Could not allocate group code")
    doc = {
        "_id": code,
        "name": body.name,
        "description": body.description,
        "adminId": user["_id"],
        "memberIds": [],
    }
    await db.groups.insert_one(doc)
    return to_out(doc)


@router.get("/{group_id}", response_model=GroupWithRole)
async def get_group(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group, role = await require_group_role(db, group_id, user["_id"])
    return {**to_out(group), "role": role}


@router.post("/{group_id}/join", response_model=GroupOut)
async def join_group(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group = await get_group_or_404(db, group_id)
    if group_role(group, user["_id"]) is None:
        await db.groups.update_one({"_id": group["_id"]}, {"$addToSet": {"memberIds": user["_id"]}})
        group = await get_group_or_404(db, group_id)
    return to_out(group)


@router.get("/{group_id}/members", response_model=list[UserOut])
async def members(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group, _ = await require_group_role(db, group_id, user["_id"], admin=True)
    users = await db.users.find({"_id": {"$in": group["memberIds"]}}).to_list(None)
    return [user_out(u) for u in users]


@router.get("/{group_id}/problems", response_model=list[ProblemOut])
async def group_problems(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group, role = await require_group_role(db, group_id, user["_id"])
    docs = await db.problems.find({"groupId": group["_id"]}).to_list(None)
    return [problem_out(p, include_hidden=role == "admin") for p in docs]
