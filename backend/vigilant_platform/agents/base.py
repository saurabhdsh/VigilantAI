from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any
from uuid import UUID


@dataclass
class AgentContext:
    db: Any
    trace_id: str
    correlation_id: str | None = None


@dataclass
class AgentResult:
    agent_name: str
    output: dict[str, Any]
    evidence_ids: list[UUID] = field(default_factory=list)
    confidence: float = 0.0
    log_entry: dict[str, Any] = field(default_factory=dict)

    def to_log(self) -> dict[str, Any]:
        return {
            "agent": self.agent_name,
            "at": datetime.now(timezone.utc).isoformat(),
            "confidence": self.confidence,
            "evidence_ids": [str(e) for e in self.evidence_ids],
            **self.log_entry,
        }
