from typing import Any, Literal

from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db import to_out


def group_role(group: dict[str, Any], user_id: str) -> Literal["admin", "member"] | None:
    if group["adminId"] == user_id:
        return "admin"
    if user_id in group.get("memberIds", []):
        return "member"
    return None


async def get_group_or_404(db: AsyncIOMotorDatabase, group_id: str) -> dict[str, Any]:
    group = await db.groups.find_one({"_id": group_id.lower()})
    if group is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Group not found")
    return group


async def require_group_role(
    db: AsyncIOMotorDatabase, group_id: str, user_id: str, admin: bool = False
) -> tuple[dict[str, Any], str]:
    group = await get_group_or_404(db, group_id)
    role = group_role(group, user_id)
    if role is None or (admin and role != "admin"):
        detail = "Group admin only" if admin else "Not a member of this group"
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail)
    return group, role


async def problem_role(
    db: AsyncIOMotorDatabase, problem: dict[str, Any], user_id: str
) -> Literal["admin", "member", "public"]:
    """Return access level for a problem or raise 403."""
    if problem.get("groupId") is None:
        return "public"
    _, role = await require_group_role(db, problem["groupId"], user_id)
    return role  # type: ignore[return-value]


def problem_out(problem: dict[str, Any], include_hidden: bool) -> dict[str, Any]:
    out = to_out(problem)
    if not include_hidden:
        out["testCases"] = [tc for tc in out["testCases"] if not tc.get("hidden")]
    return out
