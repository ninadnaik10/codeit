from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    tier: Literal["free", "pro"] = "free"
    createdAt: datetime


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class AuthOut(BaseModel):
    token: str
    user: UserOut


class TestCase(BaseModel):
    input: str = ""
    expectedOutput: str
    hidden: bool = False


class ProblemIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = ""
    testCases: list[TestCase] = Field(min_length=1)
    groupId: str | None = None


class ProblemOut(BaseModel):
    id: str
    title: str
    description: str
    testCases: list[TestCase]
    groupId: str | None


class GroupIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""


class GroupOut(BaseModel):
    id: str
    name: str
    description: str
    adminId: str
    memberIds: list[str]


class GroupWithRole(GroupOut):
    role: Literal["admin", "member"]


class GroupsOut(BaseModel):
    admin: list[GroupOut]
    member: list[GroupOut]


class TestIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = ""
    problemIds: list[str] = Field(min_length=1)


class TestOut(BaseModel):
    id: str
    groupId: str
    name: str
    description: str
    problemIds: list[str]
    createdAt: datetime


class TestWithProblems(TestOut):
    problems: list[ProblemOut]


class CaseResult(BaseModel):
    status: str
    stdout: str | None = None
    stderr: str | None = None
    compileOutput: str | None = None
    timeMs: int | None = None
    memoryKb: int | None = None
    passed: bool


class RunIn(BaseModel):
    languageId: int
    code: str
    stdin: str = ""
    expectedOutput: str | None = None


class SubmitIn(BaseModel):
    problemId: str
    languageId: int
    code: str
    testId: str | None = None


class SubmissionOut(BaseModel):
    id: str
    userId: str
    userName: str
    problemId: str
    testId: str | None
    languageId: int
    code: str
    status: str
    passed: int
    total: int
    timeMs: int | None
    results: list[CaseResult]
    createdAt: datetime


class Language(BaseModel):
    id: int
    name: str
