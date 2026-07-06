"""Route copilot synthesis to OpenAI or AWS Bedrock."""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Any

from vigilant_platform.config import Settings, get_settings
from vigilant_platform.services.llm.bedrock_client import BedrockClient
from vigilant_platform.services.llm.openai_client import OpenAIClient

logger = logging.getLogger(__name__)


class LLMRouter:
    def __init__(self, settings: Settings):
        self._settings = settings
        self._openai = OpenAIClient(settings.openai_api_key or "", settings.openai_model)
        self._bedrock = BedrockClient(settings.aws_region, settings.bedrock_model_id)

    def list_providers(self) -> list[dict[str, str]]:
        providers: list[dict[str, str]] = []
        if self._openai.is_ready() and "openai" in self._settings.enabled_llm_providers:
            providers.append({"id": "openai", "name": "OpenAI", "auth_type": "api_key"})
        if self._settings.bedrock_enabled and "bedrock" in self._settings.enabled_llm_providers:
            if self._bedrock.is_ready():
                providers.append({"id": "bedrock", "name": "AWS Bedrock", "auth_type": "iam"})
        return providers

    def default_provider(self) -> str:
        default = self._settings.default_llm_provider.lower()
        available = {p["id"] for p in self.list_providers()}
        if default in available:
            return default
        if available:
            return sorted(available)[0]
        return default

    def resolve_provider(self, provider: str | None) -> str | None:
        if not self._settings.llm_enabled:
            return None
        chosen = (provider or self.default_provider()).lower()
        available = {p["id"] for p in self.list_providers()}
        if chosen not in available:
            raise ValueError(f"LLM provider '{chosen}' is not configured or enabled")
        return chosen

    async def chat(
        self,
        messages: list[dict[str, str]],
        *,
        provider: str | None = None,
        max_tokens: int = 1200,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        chosen = self.resolve_provider(provider)
        if not chosen:
            raise ValueError("LLM synthesis is disabled")

        if chosen == "bedrock":
            text = self._bedrock.chat(messages, max_tokens=max_tokens, temperature=temperature)
            return {"text": text, "provider": "bedrock", "model": self._bedrock._resolve_model_id(self._settings.bedrock_model_id)}

        text = await self._openai.chat(messages, max_tokens=max_tokens, temperature=temperature)
        return {"text": text, "provider": "openai", "model": self._settings.openai_model}


@lru_cache
def get_llm_router() -> LLMRouter:
    return LLMRouter(get_settings())
