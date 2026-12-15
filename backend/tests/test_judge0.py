import base64
import json

import httpx
import pytest
import respx

from app.judge0 import Judge0Client, Judge0Error, normalize_output, outputs_match

URL = "http://judge0.test"


def b64(s: str) -> str:
    return base64.b64encode(s.encode()).decode()


def test_normalize():
    assert normalize_output("a  \r\nb\t\n\n") == "a\nb"
    assert outputs_match("3\n", "3")
    assert not outputs_match("3 4", "34")
    assert normalize_output(None) == ""


@respx.mock
async def test_execute_base64_roundtrip():
    route = respx.post(f"{URL}/submissions").mock(
        return_value=httpx.Response(
            201,
            json={
                "status": {"id": 3, "description": "Accepted"},
                "stdout": b64("héllo\n"),
                "stderr": None,
                "compile_output": None,
                "time": "0.05",
                "memory": 1000,
            },
        )
    )
    client = Judge0Client(URL, api_key="k")
    res = await client.execute(71, "print('héllo')", "in", "héllo")
    await client.aclose()

    req = route.calls.last.request
    assert req.url.params["base64_encoded"] == "true"
    assert req.url.params["wait"] == "true"
    assert req.headers["X-Auth-Token"] == "k"
    assert req.headers["X-RapidAPI-Key"] == "k"
    sent = json.loads(req.content)
    assert base64.b64decode(sent["source_code"]).decode() == "print('héllo')"
    assert base64.b64decode(sent["stdin"]).decode() == "in"
    assert base64.b64decode(sent["expected_output"]).decode() == "héllo"
    assert res["stdout"] == "héllo\n"
    assert res["passed"] is True and res["status"] == "Accepted"
    assert res["timeMs"] == 50 and res["memoryKb"] == 1000


@respx.mock
async def test_no_api_key_headers():
    route = respx.post(f"{URL}/submissions").mock(
        return_value=httpx.Response(200, json={"status": {"id": 3, "description": "Accepted"}})
    )
    client = Judge0Client(URL)
    await client.execute(71, "x")
    await client.aclose()
    assert "X-Auth-Token" not in route.calls.last.request.headers


@respx.mock
async def test_wrong_answer_and_compile_error():
    respx.post(f"{URL}/submissions").mock(
        side_effect=[
            httpx.Response(
                200, json={"status": {"id": 3, "description": "Accepted"}, "stdout": b64("4")}
            ),
            httpx.Response(
                200,
                json={
                    "status": {"id": 6, "description": "Compilation Error"},
                    "compile_output": b64("error: x"),
                },
            ),
        ]
    )
    client = Judge0Client(URL)
    wa = await client.execute(71, "x", "", "3")
    ce = await client.execute(54, "x", "", "3")
    await client.aclose()
    assert wa["passed"] is False and wa["status"] == "Wrong Answer"
    assert ce["passed"] is False and ce["status"] == "Compilation Error"
    assert ce["compileOutput"] == "error: x"


@respx.mock
async def test_poll_fallback():
    respx.post(f"{URL}/submissions").mock(return_value=httpx.Response(201, json={"token": "abc"}))
    respx.get(f"{URL}/submissions/abc").mock(
        side_effect=[
            httpx.Response(200, json={"status": {"id": 2, "description": "Processing"}}),
            httpx.Response(
                200, json={"status": {"id": 3, "description": "Accepted"}, "stdout": b64("ok")}
            ),
        ]
    )
    client = Judge0Client(URL, poll_interval=0)
    res = await client.execute(71, "x")
    await client.aclose()
    assert res["stdout"] == "ok" and res["passed"] is True


@respx.mock
async def test_poll_timeout():
    respx.post(f"{URL}/submissions").mock(return_value=httpx.Response(201, json={"token": "t"}))
    respx.get(f"{URL}/submissions/t").mock(
        return_value=httpx.Response(200, json={"status": {"id": 1}})
    )
    client = Judge0Client(URL, timeout=0, poll_interval=0)
    with pytest.raises(Judge0Error, match="Timed out"):
        await client.execute(71, "x")
    await client.aclose()


@respx.mock
async def test_error_mapping():
    respx.post(f"{URL}/submissions").mock(
        side_effect=[
            httpx.Response(500, text="boom"),
            httpx.ConnectError("down"),
            httpx.Response(200, text="not json"),
            httpx.Response(200, json={"status": {"id": 3}, "stdout": "!!!notb64"}),
        ]
    )
    client = Judge0Client(URL)
    with pytest.raises(Judge0Error, match="HTTP 500"):
        await client.execute(71, "x")
    with pytest.raises(Judge0Error, match="unreachable"):
        await client.execute(71, "x")
    with pytest.raises(Judge0Error, match="invalid JSON"):
        await client.execute(71, "x")
    with pytest.raises(Judge0Error, match="base64"):
        await client.execute(71, "x")
    await client.aclose()
