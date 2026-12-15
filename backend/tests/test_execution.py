from app.seed import seed
from tests.conftest import register


async def test_languages(client):
    r = await client.get("/api/languages")
    assert {lang["id"] for lang in r.json()} == {50, 54, 62, 71}


async def test_run(client, judge0):
    u = await register(client)
    r = await client.post(
        "/api/run", json={"languageId": 71, "code": "correct", "stdin": "hi"}, headers=u["headers"]
    )
    assert r.status_code == 200
    body = r.json()
    assert body["stdout"] == "hi\n"
    assert body["passed"] is True
    assert body["timeMs"] == 12 and body["memoryKb"] == 3200
    assert set(body) == {
        "status",
        "stdout",
        "stderr",
        "compileOutput",
        "timeMs",
        "memoryKb",
        "passed",
    }


async def test_run_errors(client):
    u = await register(client)
    r = await client.post("/api/run", json={"languageId": 999, "code": "x"}, headers=u["headers"])
    assert r.status_code == 400
    r = await client.post("/api/run", json={"languageId": 71, "code": "boom"}, headers=u["headers"])
    assert r.status_code == 502
    assert (await client.post("/api/run", json={"languageId": 71, "code": "x"})).status_code == 401


async def test_submit_pass_and_fail(client, db, judge0):
    await seed(db)
    u = await register(client)
    r = await client.post(
        "/api/submit",
        json={"problemId": "sum-two-numbers", "languageId": 71, "code": "correct"},
        headers=u["headers"],
    )
    assert r.status_code == 200, r.text
    s = r.json()
    assert (s["passed"], s["total"], s["status"]) == (3, 3, "Accepted")
    assert s["userName"] == "Alice" and s["testId"] is None and s["timeMs"] == 12
    assert len(judge0.calls) == 3  # hidden case included

    r = await client.post(
        "/api/submit",
        json={"problemId": "sum-two-numbers", "languageId": 71, "code": "wrong"},
        headers=u["headers"],
    )
    s = r.json()
    assert (s["passed"], s["total"], s["status"]) == (0, 3, "Wrong Answer")

    r = await client.get("/api/problems/sum-two-numbers/submissions", headers=u["headers"])
    assert len(r.json()) == 2
    assert await db.submissions.count_documents({}) == 2

    other = await register(client, "Bob")
    r = await client.get("/api/problems/sum-two-numbers/submissions", headers=other["headers"])
    assert r.json() == []


async def test_submit_errors_and_test_link(client, db):
    admin = await register(client, "Admin")
    bob = await register(client, "Bob")
    r = await client.post(
        "/api/submit",
        json={"problemId": "missing", "languageId": 71, "code": "x"},
        headers=bob["headers"],
    )
    assert r.status_code == 404

    g = (await client.post("/api/groups", json={"name": "G"}, headers=admin["headers"])).json()
    pid = (
        await client.post(
            "/api/problems",
            json={
                "title": "P",
                "testCases": [{"input": "1", "expectedOutput": "1"}],
                "groupId": g["id"],
            },
            headers=admin["headers"],
        )
    ).json()["id"]
    tid = (
        await client.post(
            f"/api/groups/{g['id']}/tests",
            json={"name": "E", "problemIds": [pid]},
            headers=admin["headers"],
        )
    ).json()["id"]
    payload = {"problemId": pid, "languageId": 71, "code": "correct", "testId": tid}

    r = await client.post("/api/submit", json=payload, headers=bob["headers"])
    assert r.status_code == 403

    await client.post(f"/api/groups/{g['id']}/join", headers=bob["headers"])
    r = await client.post("/api/submit", json=payload, headers=bob["headers"])
    assert r.status_code == 200 and r.json()["testId"] == tid

    r = await client.get(f"/api/tests/{tid}/submissions", headers=admin["headers"])
    assert [s["userId"] for s in r.json()] == [bob["user"]["id"]]

    r = await client.post("/api/submit", json={**payload, "code": "boom"}, headers=bob["headers"])
    assert r.status_code == 502
