"""Longitudinal provider coding profiles — deterministic aggregates."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_intensity import (
    compute_provider_coding_stats,
    peer_intensity_distribution,
    z_score,
)
from vigilant_platform.db.models import (
    Claim,
    ClaimAdjudicationEvent,
    ClaimLine,
    CostMetric,
    Denial,
    Encounter,
    ProcedureCode,
    Provider,
    ProviderBehaviorProfile,
)


async def refresh_provider_behavior_profile(
    db: AsyncSession,
    provider_id: UUID,
    *,
    period_days: int = 90,
) -> ProviderBehaviorProfile:
    """Upsert-style: insert a new profile row for the rolling window ending today."""
    end = date.today()
    start = end - timedelta(days=period_days)

    stats = await compute_provider_coding_stats(db, provider_id, start, end)
    prov = await db.get(Provider, provider_id)

    # Code mix by procedure code
    mix_q = (
        select(ProcedureCode.code, func.count(ClaimLine.id))
        .join(Claim, Claim.id == ClaimLine.claim_id)
        .join(ProcedureCode, ProcedureCode.id == ClaimLine.procedure_id)
        .where(Claim.provider_id == provider_id, Claim.service_from >= start, Claim.service_from <= end)
        .group_by(ProcedureCode.code)
    )
    mix_rows = (await db.execute(mix_q)).all()
    total_lines = sum(int(c) for _, c in mix_rows) or 1
    procedure_shares = {str(code): round(int(cnt) / total_lines, 4) for code, cnt in mix_rows}

    sub = select(Claim.id).where(Claim.provider_id == provider_id)
    denial_count = await db.scalar(select(func.count(Denial.id)).where(Denial.claim_id.in_(sub))) or 0
    pend_count = await db.scalar(
        select(func.count(ClaimAdjudicationEvent.id)).where(
            ClaimAdjudicationEvent.claim_id.in_(sub),
            ClaimAdjudicationEvent.event_type == "pended",
        )
    ) or 0
    appeal_count = await db.scalar(
        select(func.count(ClaimAdjudicationEvent.id)).where(
            ClaimAdjudicationEvent.claim_id.in_(sub),
            ClaimAdjudicationEvent.event_type == "appealed",
        )
    ) or 0
    overturn_count = await db.scalar(
        select(func.count(ClaimAdjudicationEvent.id)).where(
            ClaimAdjudicationEvent.claim_id.in_(sub),
            ClaimAdjudicationEvent.event_type.in_(("appeal_overturn", "reimbursement_changed")),
        )
    ) or 0

    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    peer_z = z_score(stats.intensity_proxy, peers)

    n_claims = int(
        await db.scalar(
            select(func.count(Claim.id)).where(
                Claim.provider_id == provider_id,
                Claim.service_from >= start,
                Claim.service_from <= end,
            )
        )
        or 0
    )
    n_enc = int(
        await db.scalar(
            select(func.count(Encounter.id)).where(
                Encounter.provider_id == provider_id,
                Encounter.encounter_date >= start,
                Encounter.encounter_date <= end,
            )
        )
        or 0
    )
    cm = (
        await db.execute(
            select(CostMetric)
            .where(CostMetric.provider_id == provider_id)
            .order_by(desc(CostMetric.period_end))
            .limit(1)
        )
    ).scalar_one_or_none()

    avg_claim = float(stats.total_allowed) / max(n_claims, 1)
    reimbursement_trend = {
        "total_allowed_window": str(stats.total_allowed),
        "total_units_window": str(stats.total_units),
        "intensity_proxy": stats.intensity_proxy,
        "claims_lines": stats.line_count,
        "claims_in_window": n_claims,
        "reimbursement_per_claim_avg": round(avg_claim, 2),
        "encounters_in_window": n_enc,
        "reimbursement_per_encounter_proxy": (
            round(float(stats.total_allowed) / max(n_enc, 1), 2) if n_enc else None
        ),
        "member_months_pmpm_proxy": str(cm.pmpm) if cm and cm.pmpm is not None else None,
        "episode_risk_note": "Episode-level risk adjustment available when episode grouper is integrated.",
    }
    drift_flags: dict[str, Any] = {
        "intensity_z_vs_peers": round(peer_z, 4),
        "outside_peer_band": abs(peer_z) >= 2.0,
        "operational_system_events": [
            {
                "occurred_on": str(end.replace(day=1)),
                "label": "Fee schedule & E/M weight refresh (benefit ops)",
                "impact": "monitor_intensity_shift",
            },
        ],
    }
    scores = {
        "peer_z_score": round(peer_z, 4),
        "coding_intensity_proxy": stats.intensity_proxy,
    }

    row = ProviderBehaviorProfile(
        id=uuid4(),
        provider_id=provider_id,
        period_start=start,
        period_end=end,
        coding_mix={"procedure_shares": procedure_shares, "high_value_code_frequency": procedure_shares},
        denial_count=int(denial_count),
        pend_count=int(pend_count),
        appeal_count=int(appeal_count),
        overturn_count=int(overturn_count),
        reimbursement_trend=reimbursement_trend,
        drift_flags=drift_flags,
        scores=scores,
    )
    db.add(row)
    await db.flush()
    return row
