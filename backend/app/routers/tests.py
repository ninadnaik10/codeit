import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.access import problem_out, require_group_role
from app.db import get_db, to_out
from app.models import SubmissionOut, TestIn, TestOut, TestWithProblems
from app.security import get_current_user

router = APIRouter(tags=["tests"])


async def get_test_or_404(db: AsyncIOMotorDatabase, test_id: str) -> dict[str, Any]:
    test = await db.tests.find_one({"_id": test_id})
    if test is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Test not found")
    return test


@router.get("/groups/{group_id}/tests", response_model=list[TestOut])
async def list_tests(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group, _ = await require_group_role(db, group_id, user["_id"])
    docs = await db.tests.find({"groupId": group["_id"]}).sort("createdAt", -1).to_list(None)
    return [to_out(t) for t in docs]


@router.post(
    "/groups/{group_id}/tests", response_model=TestOut, status_code=status.HTTP_201_CREATED
)
async def create_test(
    group_id: str,
    body: TestIn,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    group, _ = await require_group_role(db, group_id, user["_id"], admin=True)
    found = await db.problems.count_documents(
        {"_id": {"$in": body.problemIds}, "$or": [{"groupId": group["_id"]}, {"groupId": None}]}
    )
    if found != len(set(body.problemIds)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown problem id in problemIds")
    doc = {
        "_id": uuid.uuid4().hex,
        "groupId": group["_id"],
        "name": body.name,
        "description": body.description,
        "problemIds": body.problemIds,
        "createdAt": datetime.now(UTC),
    }
    await db.tests.insert_one(doc)
    return to_out(doc)


@router.get("/tests/{test_id}", response_model=TestWithProblems)
async def get_test(
    test_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    test = await get_test_or_404(db, test_id)
    _, role = await require_group_role(db, test["groupId"], user["_id"])
    docs = await db.problems.find({"_id": {"$in": test["problemIds"]}}).to_list(None)
    by_id = {p["_id"]: p for p in docs}
    problems = [
        problem_out(by_id[pid], include_hidden=role == "admin")
        for pid in test["problemIds"]
        if pid in by_id
    ]
    return {**to_out(test), "problems": problems}


@router.get("/tests/{test_id}/submissions", response_model=list[SubmissionOut])
async def test_submissions(
    test_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
):
    test = await get_test_or_404(db, test_id)
    await require_group_role(db, test["groupId"], user["_id"], admin=True)
    docs = await db.submissions.find({"testId": test_id}).sort("createdAt", -1).to_list(None)
    return [to_out(d) for d in docs]
