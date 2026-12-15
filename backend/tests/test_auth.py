from tests.conftest import register


async def test_health(client):
    r = await client.get("/api/health")
    assert r.json() == {"status": "ok"}


async def test_register_login_me(client):
    data = await register(client)
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["tier"] == "free"
    assert "passwordHash" not in data["user"]
    assert "createdAt" in data["user"]

    r = await client.post(
        "/api/auth/login", json={"email": "Alice@example.com", "password": "secret123"}
    )
    assert r.status_code == 200
    token = r.json()["token"]

    r = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["id"] == data["user"]["id"]


async def test_bad_password(client):
    await register(client)
    r = await client.post(
        "/api/auth/login", json={"email": "alice@example.com", "password": "wrongpass"}
    )
    assert r.status_code == 401
    assert "detail" in r.json()


async def test_duplicate_email(client):
    await register(client)
    r = await client.post(
        "/api/auth/register",
        json={"name": "A2", "email": "alice@example.com", "password": "secret123"},
    )
    assert r.status_code == 409


async def test_me_requires_auth(client):
    assert (await client.get("/api/auth/me")).status_code == 401
    r = await client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"})
    assert r.status_code == 401
