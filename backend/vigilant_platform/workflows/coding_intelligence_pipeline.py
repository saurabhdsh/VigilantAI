"""End-to-end coding intelligence: anomaly → profile → optional actions."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Claim, CodingAnalysisRun
from vigilant_platform.services.claim_anomaly_service import analyze_claim
from vigilant_platform.services.coding_action_trigger_service import trigger_actions_from_analysis
from vigilant_platform.services.provider_pattern_service import refresh_provider_behavior_profile


async def run_coding_intelligence_for_claim(
    db: AsyncSession,
    claim_id: UUID,
    *,
    trigger_event_type: str = "submitted",
    correlation_id: str | None = None,
    emit_actions: bool = True,
    refresh_profile: bool = True,
) -> CodingAnalysisRun:
    claim = await db.get(Claim, claim_id)
    if not claim:
        raise ValueError("claim not found")

    run = CodingAnalysisRun(
        id=uuid4(),
        claim_id=claim_id,
        provider_id=claim.provider_id,
        trigger_event_type=trigger_event_type,
        correlation_id=correlation_id,
        status="running",
        stage_states={"started": datetime.now(timezone.utc).isoformat()},
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    await db.flush()

    try:
        analysis = await analyze_claim(db, claim_id, analysis_version="v2")
        stages: dict = {"anomaly": "ok", "analysis_id": str(analysis.id)}
        if refresh_profile:
            prof = await refresh_provider_behavior_profile(db, claim.provider_id)
            stages["profile_id"] = str(prof.id)
        if emit_actions:
            rec = await trigger_actions_from_analysis(db, analysis)
            if rec:
                stages["recommendation_id"] = str(rec.id)
        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)
        run.composite_scores = analysis.statistical_scores
        run.stage_states = stages
    except Exception as e:
        run.status = "failed"
        run.completed_at = datetime.now(timezone.utc)
        run.stage_states = {"error": str(e)}

    await db.flush()
    return run
