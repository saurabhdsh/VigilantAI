"""AWS Bedrock Converse client for copilot synthesis."""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


class BedrockClient:
    def __init__(self, region: str, model_id: str):
        self._region = region
        self._model_id = model_id
        self._runtime: Any = None

    def _client(self):
        if self._runtime is None:
            import boto3

            self._runtime = boto3.client("bedrock-runtime", region_name=self._region)
        return self._runtime

    def _resolve_model_id(self, model_id: str) -> str:
        if model_id.startswith(("us.", "eu.", "global.", "au.", "jp.")):
            return model_id
        if model_id.startswith("anthropic.") and self._region.startswith("us-"):
            return f"us.{model_id}"
        return model_id

    def is_ready(self) -> bool:
        try:
            import boto3  # noqa: F401

            self._client()
            return True
        except Exception:
            logger.debug("Bedrock client not ready", exc_info=True)
            return False

    def chat(
        self,
        messages: list[dict[str, str]],
        *,
        max_tokens: int = 1200,
        temperature: float = 0.2,
    ) -> str:
        model_id = self._resolve_model_id(self._model_id)
        system: list[dict[str, Any]] = []
        converse_msgs: list[dict[str, Any]] = []
        for m in messages:
            role = (m.get("role") or "user").lower()
            content = (m.get("content") or "").strip()
            if not content:
                continue
            if role == "system":
                system.append({"text": content})
            else:
                converse_msgs.append(
                    {
                        "role": "assistant" if role == "assistant" else "user",
                        "content": [{"text": content}],
                    }
                )
        if not converse_msgs:
            raise ValueError("Bedrock chat requires at least one user/assistant message")

        kwargs: dict[str, Any] = {
            "modelId": model_id,
            "messages": converse_msgs,
            "inferenceConfig": {"maxTokens": max_tokens, "temperature": temperature},
        }
        if system:
            kwargs["system"] = system

        resp = self._client().converse(**kwargs)
        parts = resp["output"]["message"]["content"]
        return "\n".join(p["text"] for p in parts if p.get("text")).strip()
