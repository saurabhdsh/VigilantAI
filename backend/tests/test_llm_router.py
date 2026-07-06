"""Tests for LLM router provider selection."""

from unittest.mock import patch

import pytest

from vigilant_platform.config import Settings
from vigilant_platform.services.llm.bedrock_client import BedrockClient
from vigilant_platform.services.llm.llm_router import LLMRouter


def test_enabled_llm_providers_parses_comma_separated_env(monkeypatch):
    monkeypatch.setenv("ENABLED_LLM_PROVIDERS", "openai,bedrock")
    settings = Settings()
    assert settings.enabled_llm_providers == ["openai", "bedrock"]


def test_bedrock_resolves_us_inference_profile():
    client = BedrockClient("us-east-1", "anthropic.claude-sonnet-4-5-20250929-v1:0")
    assert client._resolve_model_id("anthropic.claude-sonnet-4-5-20250929-v1:0") == (
        "us.anthropic.claude-sonnet-4-5-20250929-v1:0"
    )
    assert client._resolve_model_id("us.anthropic.claude-sonnet-4-5-20250929-v1:0") == (
        "us.anthropic.claude-sonnet-4-5-20250929-v1:0"
    )


def test_router_lists_openai_when_key_present():
    settings = Settings(
        openai_api_key="sk-test",
        bedrock_enabled=False,
        enabled_llm_providers=["openai", "bedrock"],
    )
    router = LLMRouter(settings)
    providers = router.list_providers()
    assert any(p["id"] == "openai" for p in providers)
    assert not any(p["id"] == "bedrock" for p in providers)


def test_router_lists_bedrock_when_enabled():
    settings = Settings(
        openai_api_key=None,
        bedrock_enabled=True,
        enabled_llm_providers=["openai", "bedrock"],
    )
    router = LLMRouter(settings)
    with patch.object(router._bedrock, "is_ready", return_value=True):
        providers = router.list_providers()
    assert any(p["id"] == "bedrock" for p in providers)


@pytest.mark.asyncio
async def test_router_routes_to_bedrock():
    settings = Settings(
        openai_api_key="sk-test",
        bedrock_enabled=True,
        default_llm_provider="bedrock",
        enabled_llm_providers=["openai", "bedrock"],
    )
    router = LLMRouter(settings)
    with patch.object(router._bedrock, "is_ready", return_value=True):
        with patch.object(router._bedrock, "chat", return_value="Bedrock answer") as bedrock_chat:
            result = await router.chat([{"role": "user", "content": "Hi"}], provider="bedrock")
    bedrock_chat.assert_called_once()
    assert result["text"] == "Bedrock answer"
    assert result["provider"] == "bedrock"


@pytest.mark.asyncio
async def test_router_routes_to_openai():
    settings = Settings(
        openai_api_key="sk-test",
        bedrock_enabled=True,
        default_llm_provider="openai",
        enabled_llm_providers=["openai", "bedrock"],
    )
    router = LLMRouter(settings)
    with patch.object(router._bedrock, "is_ready", return_value=True):
        with patch.object(router._openai, "chat", return_value="OpenAI answer") as openai_chat:
            result = await router.chat([{"role": "user", "content": "Hi"}], provider="openai")
    openai_chat.assert_called_once()
    assert result["text"] == "OpenAI answer"
    assert result["provider"] == "openai"
