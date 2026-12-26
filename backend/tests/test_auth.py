import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from main import app
import app.api.routes.auth as auth_module
import app.api.routes.chat as chat_module
from app.api.routes.auth import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.database import Base, get_db
from app.db.models import Profile, ProfileOwnership, TrainingLog, User


@pytest_asyncio.fixture
async def db_session_factory():
    auth_module._rate_limit_entries.clear()
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield session_factory
    finally:
        app.dependency_overrides.clear()
        auth_module._rate_limit_entries.clear()
        await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session_factory):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as test_client:
        yield test_client


def test_password_hash_round_trip() -> None:
    password_hash = hash_password("secure-password")

    assert verify_password("secure-password", password_hash)
    assert not verify_password("wrong-password", password_hash)


def test_access_token_round_trip() -> None:
    token = create_access_token(42)

    assert decode_access_token(token) == 42


def test_access_token_rejects_invalid_signature() -> None:
    token = create_access_token(42)
    parts = token.split(".")
    parts[2] = ("A" if parts[2][0] != "A" else "B") + parts[2][1:]

    with pytest.raises(Exception) as exc_info:
        decode_access_token(".".join(parts))

    assert exc_info.value.status_code == 401


def test_access_token_rejects_expired_token() -> None:
    header = auth_module._base64url_encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}).encode()
    )
    payload = auth_module._base64url_encode(
        json.dumps(
            {
                "sub": "42",
                "exp": int(
                    (
                        datetime.now(timezone.utc) - timedelta(minutes=1)
                    ).timestamp()
                ),
            }
        ).encode()
    )
    signature = hmac.new(
        auth_module.JWT_SECRET_KEY.encode("utf-8"),
        f"{header}.{payload}".encode("ascii"),
        hashlib.sha256,
    ).digest()
    token = f"{header}.{payload}.{auth_module._base64url_encode(signature)}"

    with pytest.raises(Exception) as exc_info:
        decode_access_token(token)

    assert exc_info.value.status_code == 401


@pytest.mark.asyncio
async def test_register_login_and_me(client) -> None:
    register_response = await client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "secure-password"},
    )
    assert register_response.status_code == 201
    token = register_response.json()["access_token"]

    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": "user@example.com", "password": "secure-password"},
    )
    assert login_response.status_code == 200

    me_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "user@example.com"


@pytest.mark.asyncio
async def test_duplicate_registration_and_wrong_password(client) -> None:
    first_response = await client.post(
        "/api/v1/auth/register",
        json={"email": "duplicate@example.com", "password": "secure-password"},
    )
    assert first_response.status_code == 201

    duplicate_response = await client.post(
        "/api/v1/auth/register",
        json={"email": "duplicate@example.com", "password": "another-password"},
    )
    assert duplicate_response.status_code == 409

    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": "duplicate@example.com", "password": "wrong-password"},
    )
    assert login_response.status_code == 401


@pytest.mark.asyncio
async def test_missing_and_invalid_auth_is_rejected(client) -> None:
    missing_response = await client.get("/api/v1/auth/me")
    assert missing_response.status_code == 401

    invalid_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid-token"},
    )
    assert invalid_response.status_code == 401


@pytest.mark.asyncio
async def test_nonexistent_login_and_user_token_are_rejected(client) -> None:
    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": "missing@example.com", "password": "secure-password"},
    )
    assert login_response.status_code == 401

    missing_user_token = create_access_token(999999)
    me_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {missing_user_token}"},
    )
    assert me_response.status_code == 401


@pytest.mark.asyncio
async def test_training_log_rejects_unowned_profile(
    client,
    db_session_factory,
) -> None:
    async with db_session_factory() as session:
        owner = User(
            email="owner@example.com",
            password_hash=hash_password("secure-password"),
        )
        other_user = User(
            email="other@example.com",
            password_hash=hash_password("secure-password"),
        )
        session.add_all([owner, other_user])
        await session.flush()

        profile = Profile(
            name="所有者",
            gender="other",
            age=30,
            height=170,
            weight=65,
        )
        session.add(profile)
        await session.flush()
        session.add(ProfileOwnership(profile_id=profile.id, user_id=owner.id))
        await session.commit()
        profile_id = profile.id

    token = create_access_token(other_user.id)
    response = await client.post(
        "/api/v1/training-logs",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "profile_id": profile_id,
            "exercise": "スクワット",
            "sets": 3,
            "reps": 8,
            "weight_kg": 80,
        },
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_profile_crud_and_ownership(client, db_session_factory) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "profile@example.com", "password": "secure-password"},
    )
    token = register.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    create = await client.post(
        "/api/v1/profiles",
        headers=headers,
        json={
            "name": "テスト太郎",
            "gender": "male",
            "age": 30,
            "height": 175,
            "weight": 70,
        },
    )
    assert create.status_code == 201
    profile_id = create.json()["id"]

    listing = await client.get("/api/v1/profiles", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()) == 1

    update = await client.put(
        f"/api/v1/profiles/{profile_id}",
        headers=headers,
        json={"weight": 68},
    )
    assert update.status_code == 200
    assert update.json()["weight"] == 68

    delete = await client.delete(
        f"/api/v1/profiles/{profile_id}",
        headers=headers,
    )
    assert delete.status_code == 204

    missing = await client.get(
        f"/api/v1/profiles/{profile_id}",
        headers=headers,
    )
    assert missing.status_code == 404


@pytest.mark.asyncio
async def test_training_log_update_delete_and_cross_user_access(
    client,
) -> None:
    owner_register = await client.post(
        "/api/v1/auth/register",
        json={"email": "training-owner@example.com", "password": "secure-password"},
    )
    owner_token = owner_register.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    profile = await client.post(
        "/api/v1/profiles",
        headers=owner_headers,
        json={
            "name": "記録",
            "gender": "other",
            "age": 25,
            "height": 170,
            "weight": 60,
        },
    )
    profile_id = profile.json()["id"]

    created = await client.post(
        "/api/v1/training-logs",
        headers=owner_headers,
        json={
            "profile_id": profile_id,
            "exercise": "ベンチプレス",
            "sets": 3,
            "reps": 10,
            "weight_kg": 60,
        },
    )
    assert created.status_code == 201
    log_id = created.json()["id"]

    updated = await client.put(
        f"/api/v1/training-logs/{log_id}",
        headers=owner_headers,
        json={"weight_kg": 62.5, "memo": "調整"},
    )
    assert updated.status_code == 200
    assert updated.json()["weight_kg"] == 62.5

    other_register = await client.post(
        "/api/v1/auth/register",
        json={"email": "training-other@example.com", "password": "secure-password"},
    )
    other_headers = {
        "Authorization": f"Bearer {other_register.json()['access_token']}"
    }
    forbidden = await client.put(
        f"/api/v1/training-logs/{log_id}",
        headers=other_headers,
        json={"weight_kg": 100},
    )
    assert forbidden.status_code == 403

    deleted = await client.delete(
        f"/api/v1/training-logs/{log_id}",
        headers=owner_headers,
    )
    assert deleted.status_code == 204


@pytest.mark.asyncio
async def test_training_log_csv_import(client) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "csv-import@example.com", "password": "secure-password"},
    )
    headers = {"Authorization": f"Bearer {register.json()['access_token']}"}
    profile = await client.post(
        "/api/v1/profiles",
        headers=headers,
        json={
            "name": "CSV太郎",
            "gender": "other",
            "age": 30,
            "height": 175,
            "weight": 70,
        },
    )

    response = await client.post(
        "/api/v1/training-logs/import",
        headers=headers,
        data={"profile_id": str(profile.json()["id"])},
        files={
            "file": (
                "training.csv",
                (
                    "exercise,sets,reps,weight_kg,memo\n"
                    "スクワット,3,8,80,フォーム重視\n"
                    'ベンチプレス,4,10,60,"胸を大きく動かす"\n'
                ),
                "text/csv",
            )
        },
    )

    assert response.status_code == 201
    assert response.json()["imported"] == 2
    listing = await client.get(
        f"/api/v1/training-logs/{profile.json()['id']}",
        headers=headers,
    )
    assert {item["exercise"] for item in listing.json()} == {
        "ベンチプレス",
        "スクワット",
    }


@pytest.mark.asyncio
async def test_training_log_csv_import_is_atomic(
    client,
    db_session_factory,
) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "csv-atomic@example.com", "password": "secure-password"},
    )
    headers = {"Authorization": f"Bearer {register.json()['access_token']}"}
    profile = await client.post(
        "/api/v1/profiles",
        headers=headers,
        json={
            "name": "原子性",
            "gender": "other",
            "age": 30,
            "height": 170,
            "weight": 60,
        },
    )

    response = await client.post(
        "/api/v1/training-logs/import",
        headers=headers,
        data={"profile_id": str(profile.json()["id"])},
        files={
            "file": (
                "invalid.csv",
                (
                    "exercise,sets,reps,weight_kg,memo\n"
                    "スクワット,3,8,80,\n"
                    "デッドリフト,0,5,100,\n"
                ),
                "text/csv",
            )
        },
    )

    assert response.status_code == 422
    assert "3行目" in response.json()["detail"]
    async with db_session_factory() as session:
        result = await session.execute(select(TrainingLog))
        assert list(result.scalars().all()) == []


@pytest.mark.asyncio
async def test_recommend_requires_profile_ownership(client) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "recommend@example.com", "password": "secure-password"},
    )
    headers = {
        "Authorization": f"Bearer {register.json()['access_token']}"
    }

    response = await client.post(
        "/api/v1/recommend",
        headers=headers,
        json={"profile_id": 999999},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_recommend_success_saves_history(client, monkeypatch) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "recommend-success@example.com", "password": "secure-password"},
    )
    headers = {
        "Authorization": f"Bearer {register.json()['access_token']}"
    }

    profile = await client.post(
        "/api/v1/profiles",
        headers=headers,
        json={
            "name": "推奨テスト",
            "gender": "other",
            "age": 30,
            "height": 170,
            "weight": 65,
        },
    )
    profile_id = profile.json()["id"]

    training = await client.post(
        "/api/v1/training-logs",
        headers=headers,
        json={
            "profile_id": profile_id,
            "exercise": "スクワット",
            "sets": 3,
            "reps": 8,
            "weight_kg": 80,
        },
    )
    assert training.status_code == 201

    class MockProvider:
        model = "test-model"

        async def generate(self, prompt: str) -> str:
            return "次回は重量を少し上げて、セット間を十分に休みましょう。"

    monkeypatch.setattr(chat_module, "get_llm_provider", lambda: MockProvider())

    recommend = await client.post(
        "/api/v1/recommend",
        headers=headers,
        json={"profile_id": profile_id},
    )
    assert recommend.status_code == 200
    assert "次回" in recommend.json()["recommendation"]

    history = await client.get(
        f"/api/v1/recommendations/{profile_id}",
        headers=headers,
    )
    assert history.status_code == 200
    assert len(history.json()) == 1


@pytest.mark.asyncio
async def test_password_change_reset_and_account_delete(client) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "account@example.com", "password": "secure-password"},
    )
    assert register.status_code == 201
    headers = {"Authorization": f"Bearer {register.json()['access_token']}"}

    changed = await client.put(
        "/api/v1/auth/password",
        headers=headers,
        json={
            "current_password": "secure-password",
            "new_password": "new-secure-password",
        },
    )
    assert changed.status_code == 200

    wrong_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "account@example.com", "password": "secure-password"},
    )
    assert wrong_login.status_code == 401

    reset_request = await client.post(
        "/api/v1/auth/password/reset/request",
        json={"email": "account@example.com"},
    )
    assert reset_request.status_code == 200
    reset_token = reset_request.json().get("reset_token")
    assert reset_token

    reset_confirm = await client.post(
        "/api/v1/auth/password/reset/confirm",
        json={
            "token": reset_token,
            "new_password": "reset-secure-password",
        },
    )
    assert reset_confirm.status_code == 200

    deleted = await client.delete("/api/v1/auth/me", headers=headers)
    assert deleted.status_code == 204


@pytest.mark.asyncio
async def test_auth_rate_limit(client) -> None:
    auth_module.RATE_LIMIT_REQUESTS = 2
    try:
        for _ in range(2):
            response = await client.post(
                "/api/v1/auth/login",
                json={"email": "limit@example.com", "password": "wrong-password"},
            )
            assert response.status_code == 401

        limited = await client.post(
            "/api/v1/auth/login",
            json={"email": "limit@example.com", "password": "wrong-password"},
        )
        assert limited.status_code == 429
    finally:
        auth_module.RATE_LIMIT_REQUESTS = 10


@pytest.mark.asyncio
async def test_invalid_email_is_rejected(client) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": "invalid-email", "password": "secure-password"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_login_sets_auth_cookies_and_refresh_rotates(client) -> None:
    register = await client.post(
        "/api/v1/auth/register",
        json={"email": "cookie@example.com", "password": "secure-password"},
    )
    assert register.status_code == 201
    assert "access_token" in client.cookies
    assert "refresh_token" in client.cookies
    assert "httponly" in register.headers["set-cookie"].lower()

    me = await client.get("/api/v1/auth/me")
    assert me.status_code == 200

    refresh = await client.post("/api/v1/auth/refresh")
    assert refresh.status_code == 200
    assert "access_token" in client.cookies
    assert "refresh_token" in client.cookies

    logout = await client.post("/api/v1/auth/logout")
    assert logout.status_code == 200
    assert "access_token" not in client.cookies
    assert "refresh_token" not in client.cookies
