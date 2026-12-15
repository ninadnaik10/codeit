import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.access import problem_out, problem_role, require_group_role
from app.db import get_db, to_out
from app.models import ProblemIn, ProblemOut, SubmissionOut
from app.security import get_current_user

router = APIRouter(tags=["problems"])


@router.get("/problems", response_model=list[ProblemOut])
async def list_problems(
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    docs = await db.problems.find({"groupId": None}).to_list(None)
    return [problem_out(p, include_hidden=False) for p in docs]


@router.get("/problems/{problem_id}", response_model=ProblemOut)
async def get_problem(
    problem_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    problem = await db.problems.find_one({"_id": problem_id})
    if problem is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Problem not found")
    role = await problem_role(db, problem, user["_id"])
    return problem_out(problem, include_hidden=role == "admin")


@router.post("/problems", response_model=ProblemOut, status_code=status.HTTP_201_CREATED)
async def create_problem(
    body: ProblemIn,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group_id = body.groupId.lower() if body.groupId else None
    if group_id:
        await require_group_role(db, group_id, user["_id"], admin=True)
    doc = {
        "_id": uuid.uuid4().hex,
        "title": body.title,
        "description": body.description,
        "testCases": [tc.model_dump() for tc in body.testCases],
        "groupId": group_id,
        "authorId": user["_id"],
    }
    await db.problems.insert_one(doc)
    return problem_out(doc, include_hidden=True)


@router.get("/problems/{problem_id}/submissions", response_model=list[SubmissionOut])
async def my_submissions(
    problem_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    docs = (
        await db.submissions.find({"problemId": problem_id, "userId": user["_id"]})
        .sort("createdAt", -1)
        .to_list(None)
    )
    return [to_out(d) for d in docs]
