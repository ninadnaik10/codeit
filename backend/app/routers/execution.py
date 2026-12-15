import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.access import problem_role, require_group_role
from app.db import get_db, to_out
from app.judge0 import LANGUAGE_IDS, LANGUAGES, Judge0Client, Judge0Error, get_judge0
from app.models import CaseResult, Language, RunIn, SubmissionOut, SubmitIn
from app.security import get_current_user

router = APIRouter(tags=["execution"])


def check_language(language_id: int) -> None:
    if language_id not in LANGUAGE_IDS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unsupported language")


@router.get("/languages", response_model=list[Language])
async def languages():
    return LANGUAGES


@router.post("/run", response_model=CaseResult)
async def run(
    body: RunIn,
    user: dict[str, Any] = Depends(get_current_user),
    judge0: Judge0Client = Depends(get_judge0),
):
    check_language(body.languageId)
    try:
        return await judge0.execute(
            body.languageId, body.code, body.stdin, body.expectedOutput
        )
    except Judge0Error as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc


@router.post("/submit", response_model=SubmissionOut)
async def submit(
    body: SubmitIn,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict[str, Any] = Depends(get_current_user),
    judge0: Judge0Client = Depends(get_judge0),
):
    check_language(body.languageId)
    problem = await db.problems.find_one({"_id": body.problemId})
    if problem is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Problem not found")
    await problem_role(db, problem, user["_id"])
    if body.testId is not None:
        test = await db.tests.find_one({"_id": body.testId})
        if test is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Test not found")
        await require_group_role(db, test["groupId"], user["_id"])
        if body.problemId not in test["problemIds"]:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Problem not part of test")

    results: list[dict[str, Any]] = []
    try:
        for tc in problem["testCases"]:
            results.append(
                await judge0.execute(
                    body.languageId, body.code, tc.get("input", ""), tc["expectedOutput"]
                )
            )
    except Judge0Error as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc

    passed = sum(1 for r in results if r["passed"])
    total = len(results)
    if passed == total:
        overall = "Accepted"
    else:
        overall = next(r["status"] for r in results if not r["passed"])
    times = [r["timeMs"] for r in results if r["timeMs"] is not None]
    doc = {
        "_id": uuid.uuid4().hex,
        "userId": user["_id"],
        "userName": user["name"],
        "problemId": body.problemId,
        "testId": body.testId,
        "languageId": body.languageId,
        "code": body.code,
        "status": overall,
        "passed": passed,
        "total": total,
        "timeMs": max(times) if times else None,
        "results": results,
        "createdAt": datetime.now(UTC),
    }
    await db.submissions.insert_one(doc)
    return to_out(doc)
