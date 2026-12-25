import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

import httpx
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from main import app
import app.api.routes.auth as auth_module
from app.api.routes.auth import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.database import Base, get_db
from app.db.models import Profile, ProfileOwnership, User


@pytest_asyncio.fixture
async def db_session_factory():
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
