import asyncio
import base64
import time
from typing import Any

import httpx
from fastapi import Request

from app.config import get_settings

LANGUAGES: list[dict[str, Any]] = [
    {"id": 50, "name": "C"},
    {"id": 54, "name": "C++"},
    {"id": 62, "name": "Java"},
    {"id": 71, "name": "Python"},
]
LANGUAGE_IDS = {lang["id"] for lang in LANGUAGES}

STATUS_ACCEPTED = 3
STATUS_WRONG_ANSWER = 4


class Judge0Error(Exception):
    """Raised when Judge0 is unreachable or returns an unusable response."""


def b64encode(value: str | None) -> str | None:
    if value is None:
        return None
    return base64.b64encode(value.encode()).decode()


def b64decode(value: str | None) -> str | None:
    if value is None:
        return None
    try:
        return base64.b64decode(value).decode("utf-8", errors="replace")
    except (ValueError, TypeError) as exc:
        raise Judge0Error("Invalid base64 in Judge0 response") from exc


def normalize_output(value: str | None) -> str:
    if value is None:
        return ""
    lines = [line.rstrip() for line in value.replace("\r\n", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def outputs_match(actual: str | None, expected: str | None) -> bool:
    return normalize_output(actual) == normalize_output(expected)


def build_case_result(data: dict[str, Any], expected_output: str | None) -> dict[str, Any]:
    status = data.get("status") or {}
    status_id = status.get("id")
    description = status.get("description") or "Unknown"
    stdout = b64decode(data.get("stdout"))
    stderr = b64decode(data.get("stderr"))
    compile_output = b64decode(data.get("compile_output"))
    raw_time = data.get("time")
    time_ms = round(float(raw_time) * 1000) if raw_time not in (None, "") else None
    memory = data.get("memory")

    if expected_output is None:
        passed = status_id == STATUS_ACCEPTED
        if passed:
            # No expected output: Judge0's "Accepted" only means the program exited cleanly.
            description = "Ran successfully"
    else:
        passed = status_id in (STATUS_ACCEPTED, STATUS_WRONG_ANSWER) and outputs_match(
            stdout, expected_output
        )
        if passed:
            description = "Accepted"
        elif status_id == STATUS_ACCEPTED:
            description = "Wrong Answer"

    return {
        "status": description,
        "stdout": stdout,
        "stderr": stderr,
        "compileOutput": compile_output,
        "timeMs": time_ms,
        "memoryKb": int(memory) if memory is not None else None,
        "passed": passed,
    }


class Judge0Client:
    def __init__(
        self,
        base_url: str,
        api_key: str | None = None,
        timeout: float = 30.0,
        poll_interval: float = 0.5,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.poll_interval = poll_interval
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["X-Auth-Token"] = api_key
            headers["X-RapidAPI-Key"] = api_key
        self._http = httpx.AsyncClient(
            base_url=self.base_url, headers=headers, timeout=timeout, transport=transport
        )

    async def aclose(self) -> None:
        await self._http.aclose()

    async def _request(self, method: str, url: str, **kwargs: Any) -> dict[str, Any]:
        try:
            resp = await self._http.request(method, url, **kwargs)
        except httpx.HTTPError as exc:
            raise Judge0Error(f"Judge0 unreachable: {exc}") from exc
        if resp.status_code >= 400:
            raise Judge0Error(f"Judge0 returned HTTP {resp.status_code}")
        try:
            data = resp.json()
        except ValueError as exc:
            raise Judge0Error("Judge0 returned invalid JSON") from exc
        if not isinstance(data, dict):
            raise Judge0Error("Judge0 returned unexpected payload")
        return data

    async def execute(
        self,
        language_id: int,
        code: str,
        stdin: str | None = None,
        expected_output: str | None = None,
    ) -> dict[str, Any]:
        body = {
            "language_id": language_id,
            "source_code": b64encode(code),
            "stdin": b64encode(stdin or ""),
        }
        if expected_output is not None:
            body["expected_output"] = b64encode(expected_output)
        data = await self._request(
            "POST", "/submissions", params={"base64_encoded": "true", "wait": "true"}, json=body
        )
        if (data.get("status") or {}).get("id", 0) <= 2:
            token = data.get("token")
            if not token:
                raise Judge0Error("Judge0 returned no token")
            data = await self._poll(token)
        return build_case_result(data, expected_output)

    async def _poll(self, token: str) -> dict[str, Any]:
        deadline = time.monotonic() + self.timeout
        while True:
            data = await self._request(
                "GET", f"/submissions/{token}", params={"base64_encoded": "true", "fields": "*"}
            )
            if (data.get("status") or {}).get("id", 0) > 2:
                return data
            if time.monotonic() >= deadline:
                raise Judge0Error("Timed out waiting for Judge0")
            await asyncio.sleep(self.poll_interval)


def get_judge0(request: Request) -> Judge0Client:
    client = getattr(request.app.state, "judge0", None)
    if client is None:
        s = get_settings()
        client = Judge0Client(s.JUDGE0_URL, s.JUDGE0_API_KEY, s.JUDGE0_TIMEOUT)
        request.app.state.judge0 = client
    return client
