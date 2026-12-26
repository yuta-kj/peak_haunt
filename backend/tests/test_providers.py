import os
import pytest

import app.config as config
from main import parse_cors_origins
from app.providers.openai import OpenAIProvider


def test_parse_cors_origins() -> None:
    assert parse_cors_origins(
        " http://localhost:3000,https://app.example.com, "
    ) == [
        "http://localhost:3000",
        "https://app.example.com",
    ]


def test_parse_cors_origins_rejects_empty_value() -> None:
    with pytest.raises(ValueError):
        parse_cors_origins(" , ")


def test_llm_provider_factory_rejects_unknown(monkeypatch) -> None:
    monkeypatch.setattr(config, "LLM_PROVIDER", "unknown")
    try:
        config.get_llm_provider()
        assert False, "unknown provider must raise"
    except ValueError:
        pass


def test_openai_provider_uses_configured_model(monkeypatch) -> None:
    provider = OpenAIProvider(
        api_key="test",
        model="test-model",
        base_url="https://example.com/v1",
    )

    assert provider.model == "test-model"
    assert provider.base_url == "https://example.com/v1"


def test_embedding_provider_factory_disabled(monkeypatch) -> None:
    monkeypatch.setattr(config, "EMBEDDING_PROVIDER", "none")
    provider = config.get_embedding_provider()

    assert provider.embed.__name__ == "embed"


@pytest.mark.asyncio
async def test_disabled_embedding_provider_returns_empty_vector(monkeypatch) -> None:
    monkeypatch.setattr(config, "EMBEDDING_PROVIDER", "none")
    provider = config.get_embedding_provider()

    vector = await provider.embed("スクワット")

    assert vector == []
