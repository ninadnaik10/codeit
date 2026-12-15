import base64
import os
from typing import Any

os.environ.setdefault("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")

import pytest
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

from app.db import get_db
from app.judge0 import Judge0Error, build_case_result, get_judge0
from app.main import create_app


def _b64(value: str) -> str:
    return base64.b64encode(value.encode()).decode()


class FakeJudge0:
    """Code 'correct' echoes expected output, 'wrong' prints garbage, 'boom' errors."""

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    async def execute(
        self,
        language_id: int,
        code: str,
        stdin: str | None = None,
        expected_output: str | None = None,
    ) -> dict[str, Any]:
        self.calls.append({"languageId": language_id, "code": code, "stdin": stdin})
        if code == "boom":
            raise Judge0Error("Judge0 unreachable")
        if code == "correct":
            out = (expected_output or stdin or "") + "\n"
        else:
            out = "nope\n"
        data = {
            "status": {"id": 3, "description": "Accepted"},
            "stdout": _b64(out),
            "stderr": None,
            "compile_output": None,
            "time": "0.012",
            "memory": 3200,
        }
        return build_case_result(data, expected_output)


@pytest.fixture
def db():
    return AsyncMongoMockClient()["codeit_test"]


@pytest.fixture
def judge0():
    return FakeJudge0()


@pytest.fixture
async def client(db, judge0):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_judge0] = lambda: judge0
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def register(client: AsyncClient, name: str = "Alice", email: str | None = None) -> dict:
    email = email or f"{name.lower()}@example.com"
    r = await client.post(
        "/api/auth/register", json={"name": name, "email": email, "password": "secret123"}
    )
    assert r.status_code == 201, r.text
    data = r.json()
    data["headers"] = {"Authorization": f"Bearer {data['token']}"}
    return data
