"""LLM provider clients and router (OpenAI + AWS Bedrock)."""

from vigilant_platform.services.llm.llm_router import LLMRouter, get_llm_router

__all__ = ["LLMRouter", "get_llm_router"]
