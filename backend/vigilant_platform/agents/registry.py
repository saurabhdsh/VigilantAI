"""Agent registry — plug-in map of agent_id -> callable."""

from __future__ import annotations

from typing import Any, Awaitable, Callable

from vigilant_platform.agents.base import AgentContext, AgentResult

AgentFn = Callable[[AgentContext, dict[str, Any]], Awaitable[AgentResult]]

_REGISTRY: dict[str, AgentFn] = {}


def register(agent_id: str):
    def deco(fn: AgentFn) -> AgentFn:
        _REGISTRY[agent_id] = fn
        return fn

    return deco


def get_agent(agent_id: str) -> AgentFn | None:
    return _REGISTRY.get(agent_id)


def list_agents() -> list[str]:
    return sorted(_REGISTRY.keys())
