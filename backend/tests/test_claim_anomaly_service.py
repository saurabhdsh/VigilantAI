"""Deterministic coding anomaly analysis — integration against SQLite memory."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from vigilant_platform.analytics.coding_drift import monthly_code_mix_series
from vigilant_platform.db.models import Claim, ClaimLine, ProcedureCode, Provider
from vigilant_platform.db.session import Base
from vigilant_platform.services.claim_anomaly_service import analyze_claim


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
async def test_analyze_claim_persists_scores(memory_session: AsyncSession):
    db = memory_session
    pid = uuid4()
    cid = uuid4()
    lid = uuid4()
    proc_id = uuid4()

    db.add(
        Provider(
            id=pid,
            npi="1999999999",
            name="Dr. Test",
            group_id=None,
            specialty_id=None,
            network_id=None,
            region_code="US-WEST",
        )
    )
    db.add(
        ProcedureCode(
            id=proc_id,
            code="99214",
            code_type="CPT",
            description="Office visit",
        )
    )
    db.add(
        Claim(
            id=cid,
            claim_number="T-CLM-1",
            provider_id=pid,
            facility_id=None,
            service_from=date.today() - timedelta(days=10),
            claim_type="PROF",
            total_allowed=Decimal("800"),
            total_paid=Decimal("760"),
            raw_metadata={"facility_place_of_service": "11"},
        )
    )
    db.add(
        ClaimLine(
            id=lid,
            claim_id=cid,
            line_number=1,
            procedure_id=proc_id,
            diagnosis_ids=["I10"],
            units=Decimal("3"),
            modifiers=["25"],
            place_of_service="11",
            allowed=Decimal("800"),
            paid=Decimal("760"),
        )
    )
    await db.commit()

    row = await analyze_claim(db, cid)
    await db.commit()

    assert row.statistical_scores
    assert "severity_score" in row.statistical_scores
    assert row.rule_hits["units_anomalies"]


@pytest.mark.asyncio
async def test_monthly_drift_empty(memory_session: AsyncSession):
    db = memory_session
    pid = uuid4()
    db.add(
        Provider(
            id=pid,
            npi="1888888888",
            name="Dr. Empty",
            group_id=None,
            specialty_id=None,
            network_id=None,
            region_code=None,
        )
    )
    await db.commit()
    out = await monthly_code_mix_series(db, pid, months=4)
    assert out["monthly_series"] == []
