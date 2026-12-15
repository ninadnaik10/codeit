from app.seed import seed
from tests.conftest import register

CASES = [
    {"input": "1", "expectedOutput": "1"},
    {"input": "2", "expectedOutput": "2", "hidden": True},
]


async def _group(client, admin):
    r = await client.post(
        "/api/groups", json={"name": "G", "description": "d"}, headers=admin["headers"]
    )
    assert r.status_code == 201
    return r.json()


async def test_group_create_join_role(client):
    admin = await register(client, "Admin")
    bob = await register(client, "Bob")
    eve = await register(client, "Eve")
    g = await _group(client, admin)
    assert len(g["id"]) == 8 and g["id"] == g["id"].lower()
    assert g["adminId"] == admin["user"]["id"]

    r = await client.get(f"/api/groups/{g['id']}", headers=admin["headers"])
    assert r.json()["role"] == "admin"

    assert (await client.get(f"/api/groups/{g['id']}", headers=eve["headers"])).status_code == 403

    r = await client.post(f"/api/groups/{g['id'].upper()}/join", headers=bob["headers"])
    assert r.status_code == 200
    assert bob["user"]["id"] in r.json()["memberIds"]

    r = await client.get(f"/api/groups/{g['id']}", headers=bob["headers"])
    assert r.json()["role"] == "member"

    r = await client.get("/api/groups", headers=bob["headers"])
    assert [x["id"] for x in r.json()["member"]] == [g["id"]]
    assert r.json()["admin"] == []
    r = await client.get("/api/groups", headers=admin["headers"])
    assert [x["id"] for x in r.json()["admin"]] == [g["id"]]

    r = await client.get(f"/api/groups/{g['id']}/members", headers=admin["headers"])
    assert [u["id"] for u in r.json()] == [bob["user"]["id"]]
    r = await client.get(f"/api/groups/{g['id']}/members", headers=bob["headers"])
    assert r.status_code == 403

    assert (
        await client.post("/api/groups/zzzzzzzz/join", headers=bob["headers"])
    ).status_code == 404


async def test_problems_hidden_stripped(client, db):
    await seed(db)
    admin = await register(client, "Admin")
    bob = await register(client, "Bob")
    r = await client.get("/api/problems", headers=bob["headers"])
    assert len(r.json()) == 3
    for p in r.json():
        assert all(not tc["hidden"] for tc in p["testCases"])

    g = await _group(client, admin)
    body = {"title": "P", "description": "x", "testCases": CASES, "groupId": g["id"]}
    r = await client.post("/api/problems", json=body, headers=bob["headers"])
    assert r.status_code == 403
    r = await client.post("/api/problems", json=body, headers=admin["headers"])
    assert r.status_code == 201
    pid = r.json()["id"]
    assert len(r.json()["testCases"]) == 2

    # not in public list
    r = await client.get("/api/problems", headers=bob["headers"])
    assert pid not in [p["id"] for p in r.json()]

    assert (await client.get(f"/api/problems/{pid}", headers=bob["headers"])).status_code == 403
    await client.post(f"/api/groups/{g['id']}/join", headers=bob["headers"])
    r = await client.get(f"/api/problems/{pid}", headers=bob["headers"])
    assert len(r.json()["testCases"]) == 1
    r = await client.get(f"/api/problems/{pid}", headers=admin["headers"])
    assert len(r.json()["testCases"]) == 2

    r = await client.get(f"/api/groups/{g['id']}/problems", headers=bob["headers"])
    assert len(r.json()) == 1 and len(r.json()[0]["testCases"]) == 1

    assert (await client.get("/api/problems/missing", headers=bob["headers"])).status_code == 404

    r = await client.post(
        "/api/problems", json={"title": "Pub", "testCases": CASES}, headers=bob["headers"]
    )
    assert r.status_code == 201 and r.json()["groupId"] is None


async def test_tests_crud(client, db):
    admin = await register(client, "Admin")
    bob = await register(client, "Bob")
    g = await _group(client, admin)
    r = await client.post(
        "/api/problems",
        json={"title": "P", "testCases": CASES, "groupId": g["id"]},
        headers=admin["headers"],
    )
    pid = r.json()["id"]

    body = {"name": "Exam", "description": "d", "problemIds": [pid]}
    await client.post(f"/api/groups/{g['id']}/join", headers=bob["headers"])
    r = await client.post(f"/api/groups/{g['id']}/tests", json=body, headers=bob["headers"])
    assert r.status_code == 403
    r = await client.post(
        f"/api/groups/{g['id']}/tests",
        json={**body, "problemIds": ["nope"]},
        headers=admin["headers"],
    )
    assert r.status_code == 400
    r = await client.post(f"/api/groups/{g['id']}/tests", json=body, headers=admin["headers"])
    assert r.status_code == 201
    test = r.json()
    assert test["groupId"] == g["id"] and "createdAt" in test

    r = await client.get(f"/api/groups/{g['id']}/tests", headers=bob["headers"])
    assert [t["id"] for t in r.json()] == [test["id"]]

    r = await client.get(f"/api/tests/{test['id']}", headers=bob["headers"])
    assert r.status_code == 200
    assert r.json()["problems"][0]["id"] == pid
    assert len(r.json()["problems"][0]["testCases"]) == 1

    r = await client.get(f"/api/tests/{test['id']}/submissions", headers=bob["headers"])
    assert r.status_code == 403
    r = await client.get(f"/api/tests/{test['id']}/submissions", headers=admin["headers"])
    assert r.status_code == 200 and r.json() == []

    assert (await client.get("/api/tests/missing", headers=bob["headers"])).status_code == 404
