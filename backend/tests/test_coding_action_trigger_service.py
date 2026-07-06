"""Tests for coding action recommendation deduplication."""

from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from vigilant_platform.db.models import Claim, ClaimAnomalyAnalysis, Provider, Recommendation
from vigilant_platform.db.session import Base
from vigilant_platform.services.coding_action_trigger_service import (
    dedupe_pending_coding_actions,
    trigger_actions_from_analysis,
)


@pytest.fixture
async def memory_session() -> AsyncSession:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_dedupe_collapses_duplicate_pending_claim_actions(memory_session: AsyncSession):
    provider_id = uuid4()
    claim_id = uuid4()
    memory_session.add(
        Provider(
            id=provider_id,
            name="Test Provider",
            npi="1234567890",
            region_code="US-WEST",
        )
    )
    for _ in range(3):
        memory_session.add(
            Recommendation(
                id=uuid4(),
                title="Coding action: siu escalation — claim PRO-TEST-01",
                narrative="dup",
                rec_type="coding_siu_escalation",
                provider_id=provider_id,
                priority_score=Decimal("90.0"),
                confidence=Decimal("0.8"),
                urgency="high",
                owner_team="coding_integrity",
                impacted_metrics={"claim_id": str(claim_id)},
                evidence_ids=[str(uuid4())],
                human_review_required=True,
                status="pending",
                created_at=datetime.now(timezone.utc),
            )
        )
    await memory_session.flush()

    removed = await dedupe_pending_coding_actions(memory_session, provider_id=provider_id)
    assert removed == 2

    remaining = (
        await memory_session.execute(
            select(Recommendation).where(
                Recommendation.provider_id == provider_id,
                Recommendation.rec_type == "coding_siu_escalation",
                Recommendation.status == "pending",
            )
        )
    ).scalars().all()
    assert len(remaining) == 1


@pytest.mark.asyncio
async def test_trigger_reuses_pending_action_for_same_claim(memory_session: AsyncSession):
    provider_id = uuid4()
    claim_id = uuid4()
    memory_session.add(
        Provider(
            id=provider_id,
            name="Test Provider",
            npi="1234567891",
            region_code="US-WEST",
        )
    )
    memory_session.add(
        Claim(
            id=claim_id,
            provider_id=provider_id,
            claim_number="PRO-2026-104821-01",
            claim_type="PROF",
            service_from=date.today(),
        )
    )
    analysis = ClaimAnomalyAnalysis(
        id=uuid4(),
        claim_id=claim_id,
        provider_id=provider_id,
        analyzed_at=datetime.now(timezone.utc),
        claim_suspicion_score=Decimal("80.0"),
        rule_hits={},
        statistical_scores={
            "severity_score": 88.0,
            "financial_impact_score": 75.0,
            "peer_deviation_score": 60.0,
            "anomaly_confidence_score": 70.0,
        },
    )
    memory_session.add(analysis)
    await memory_session.flush()

    first = await trigger_actions_from_analysis(memory_session, analysis)
    assert first is not None

    analysis2 = ClaimAnomalyAnalysis(
        id=uuid4(),
        claim_id=claim_id,
        provider_id=provider_id,
        analyzed_at=datetime.now(timezone.utc),
        claim_suspicion_score=Decimal("82.0"),
        rule_hits={},
        statistical_scores={
            "severity_score": 90.0,
            "financial_impact_score": 78.0,
            "peer_deviation_score": 62.0,
            "anomaly_confidence_score": 72.0,
        },
    )
    memory_session.add(analysis2)
    await memory_session.flush()

    second = await trigger_actions_from_analysis(memory_session, analysis2)
    assert second is not None
    assert second.id == first.id

    count = (
        await memory_session.execute(
            select(Recommendation).where(
                Recommendation.provider_id == provider_id,
                Recommendation.rec_type == "coding_siu_escalation",
                Recommendation.status == "pending",
            )
        )
    ).scalars().all()
    assert len(count) == 1
