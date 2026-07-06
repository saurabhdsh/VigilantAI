"""Prioritized next-best actions with evidence — deterministic scoring."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Recommendation


async def create_recommendation(
    db: AsyncSession,
    *,
    title: str,
    rec_type: str,
    priority_score: Decimal,
    confidence: Decimal,
    urgency: str,
    owner_team: str,
    narrative: str | None = None,
    provider_id: UUID | None = None,
    estimated_impact_usd: Decimal | None = None,
    impacted_metrics: dict[str, Any] | None = None,
    evidence_ids: list[UUID] | None = None,
    agent_trace: dict[str, Any] | None = None,
    human_review_required: bool = False,
    policy_version_refs: list[str] | None = None,
) -> Recommendation:
    ev_store: list[str] | None = None
    if evidence_ids is not None:
        ev_store = [str(x) for x in evidence_ids]
    rec = Recommendation(
        id=uuid4(),
        title=title,
        narrative=narrative,
        rec_type=rec_type,
        provider_id=provider_id,
        priority_score=priority_score,
        confidence=confidence,
        urgency=urgency,
        owner_team=owner_team,
        estimated_impact_usd=estimated_impact_usd,
        impacted_metrics=impacted_metrics,
        evidence_ids=ev_store,
        agent_trace=agent_trace,
        human_review_required=human_review_required,
        status="pending",
        created_at=datetime.now(timezone.utc),
        policy_version_refs=policy_version_refs,
    )
    db.add(rec)
    await db.commit()
    await db.refresh(rec)
    return rec


def score_priority(
    *,
    impact_usd: float,
    confidence: float,
    urgency_weight: float = 1.0,
) -> Decimal:
    raw = impact_usd * 0.001 + confidence * 100 + urgency_weight * 10
    return Decimal(str(round(raw, 4)))
