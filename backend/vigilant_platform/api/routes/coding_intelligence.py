"""Coding intelligence & upcoding — operational UI APIs."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_drift import monthly_code_mix_series
from vigilant_platform.analytics.coding_intensity import (
    compute_provider_coding_stats,
    peer_intensity_distribution,
    z_score,
)
from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import (
    ActionOutcomeSnapshot,
    Claim,
    ClaimAdjudicationEvent,
    ClaimAnomalyAnalysis,
    CodingAnalysisRun,
    Denial,
    HITLReview,
    PolicyGapFinding,
    Provider,
    ProviderBehaviorProfile,
    Recommendation,
    RecommendationLifecycleEvent,
)
from vigilant_platform.services.coding_intensity_service import composite_from_analysis
from vigilant_platform.services.investigation_service import list_cases_for_provider, open_case, update_case
from vigilant_platform.services.peer_benchmark_service import peer_comparison_enriched
from vigilant_platform.workflows.coding_intelligence_pipeline import run_coding_intelligence_for_claim

router = APIRouter(prefix="/coding-intelligence", tags=["coding-intelligence"])


def _scores_dict(
    db_row: Any,
    peer_z: float,
    intensity_proxy: float,
    total_allowed: Decimal,
    denial_amt: Decimal,
) -> dict[str, Any]:
    allowed_f = float(total_allowed) if total_allowed else 1.0
    denial_ratio = min(1.0, float(denial_amt) / max(allowed_f, 1.0))
    peer_dev = max(0.0, min(100.0, abs(peer_z) * 25.0))
    coding_intensity = max(0.0, min(100.0, 50.0 + peer_z * 15.0))
    reimbursement_risk = max(0.0, min(100.0, 40.0 * denial_ratio + peer_dev * 0.4))
    return {
        "coding_intensity_score": coding_intensity,
        "reimbursement_risk_score": reimbursement_risk,
        "peer_deviation_score": peer_dev,
        "intensity_proxy": intensity_proxy,
        "peer_z_score": peer_z,
        "total_allowed_current": str(total_allowed),
        "denial_exposure_approx": str(denial_amt),
    }


@router.get("/claims/workbench")
async def claim_anomaly_workbench(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    min_suspicion: float = Query(0, ge=0, le=100),
    limit: int = Query(50, ge=1, le=200),
    provider_id: UUID | None = Query(
        None,
        description="When set, only flagged analyses for this provider (matches top-bar scope).",
    ),
):
    q = (
        select(ClaimAnomalyAnalysis, Claim.claim_number)
        .join(Claim, Claim.id == ClaimAnomalyAnalysis.claim_id)
        .where(ClaimAnomalyAnalysis.claim_suspicion_score >= min_suspicion)
    )
    if provider_id is not None:
        q = q.where(ClaimAnomalyAnalysis.provider_id == provider_id)
    q = q.order_by(desc(ClaimAnomalyAnalysis.analyzed_at)).limit(limit)
    rows = (await db.execute(q)).all()
    return {
        "items": [
            {
                "analysis_id": str(a.id),
                "claim_id": str(a.claim_id),
                "claim_number": num,
                "provider_id": str(a.provider_id),
                "claim_suspicion_score": float(a.claim_suspicion_score),
                "analyzed_at": a.analyzed_at.isoformat(),
                "composite_scores": composite_from_analysis(a),
                "severity_score": (a.statistical_scores or {}).get("severity_score"),
            }
            for a, num in rows
        ]
    }


@router.get("/providers/{provider_id}/claims")
async def list_claims_for_provider(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = Query(25, ge=1, le=200),
):
    """Recent claims for a provider — use `claim_id` with POST .../runs/claim/{claim_id}."""
    q = (
        select(Claim.id, Claim.claim_number, Claim.service_from)
        .where(Claim.provider_id == provider_id)
        .order_by(desc(Claim.service_from))
        .limit(limit)
    )
    rows = (await db.execute(q)).all()
    return {
        "provider_id": str(provider_id),
        "items": [
            {"claim_id": str(cid), "claim_number": num, "service_from": str(svc)}
            for cid, num, svc in rows
        ],
    }


@router.get("/claims/{claim_id}/anomaly")
async def claim_anomaly_detail(
    claim_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    q = (
        select(ClaimAnomalyAnalysis)
        .where(ClaimAnomalyAnalysis.claim_id == claim_id)
        .order_by(desc(ClaimAnomalyAnalysis.analyzed_at))
        .limit(1)
    )
    row = (await db.execute(q)).scalar_one_or_none()
    if not row:
        raise HTTPException(404, "no analysis for claim")
    return {
        "id": str(row.id),
        "claim_id": str(row.claim_id),
        "provider_id": str(row.provider_id),
        "claim_suspicion_score": float(row.claim_suspicion_score),
        "rule_hits": row.rule_hits,
        "line_evaluations": row.line_evaluations,
        "statistical_scores": row.statistical_scores,
        "evidence_artifact_ids": row.evidence_artifact_ids or [],
        "explanation_trace": {"analysis_version": row.analysis_version},
    }


@router.get("/providers/{provider_id}/behavior-profile")
async def provider_behavior_profile(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    q = (
        select(ProviderBehaviorProfile)
        .where(ProviderBehaviorProfile.provider_id == provider_id)
        .order_by(desc(ProviderBehaviorProfile.period_end))
        .limit(1)
    )
    row = (await db.execute(q)).scalar_one_or_none()
    if not row:
        return {"provider_id": str(provider_id), "profile": None}
    return {
        "provider_id": str(provider_id),
        "profile": {
            "id": str(row.id),
            "period_start": str(row.period_start),
            "period_end": str(row.period_end),
            "coding_mix": row.coding_mix,
            "denial_count": row.denial_count,
            "pend_count": row.pend_count,
            "appeal_count": row.appeal_count,
            "overturn_count": row.overturn_count,
            "reimbursement_trend": row.reimbursement_trend,
            "drift_flags": row.drift_flags,
            "scores": row.scores,
        },
    }


@router.get("/providers/{provider_id}/coding-intensity-trend")
async def coding_intensity_trend(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    window_days: int = Query(90, ge=7, le=730),
):
    end = date.today()
    start = end - timedelta(days=window_days)
    cur = await compute_provider_coding_stats(db, provider_id, start, end)
    prov = await db.get(Provider, provider_id)
    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    z = z_score(cur.intensity_proxy, peers)
    denials = await db.execute(
        select(func.coalesce(func.sum(Denial.amount), 0))
        .join(Claim, Claim.id == Denial.claim_id)
        .where(Claim.provider_id == provider_id)
    )
    denial_amt = denials.scalar() or Decimal("0")
    return {
        "provider_id": str(provider_id),
        "window_days": window_days,
        **_scores_dict(None, z, cur.intensity_proxy, cur.total_allowed, Decimal(str(denial_amt))),
    }


@router.get("/providers/{provider_id}/denial-pend-appeal-linkage")
async def denial_pend_appeal_linkage(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    sub = select(Claim.id).where(Claim.provider_id == provider_id)
    ev = await db.execute(
        select(ClaimAdjudicationEvent)
        .where(ClaimAdjudicationEvent.claim_id.in_(sub))
        .order_by(desc(ClaimAdjudicationEvent.occurred_at))
        .limit(100)
    )
    events = ev.scalars().all()
    by_event_type: dict[str, int] = {}
    for e in events:
        by_event_type[e.event_type] = by_event_type.get(e.event_type, 0) + 1
    return {
        "provider_id": str(provider_id),
        "summary": {
            "total": len(events),
            "by_event_type": by_event_type,
        },
        "recent_events": [
            {
                "claim_id": str(e.claim_id),
                "event_type": e.event_type,
                "occurred_at": e.occurred_at.isoformat(),
                "reason_code": e.reason_code,
            }
            for e in events
        ],
    }


@router.get("/providers/{provider_id}/peer-comparison")
async def peer_comparison(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    window_days: int = Query(90, ge=7, le=730),
):
    return await peer_comparison_enriched(db, provider_id, window_days=window_days)


@router.get("/providers/{provider_id}/drift")
async def coding_drift(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    months: int = Query(6, ge=2, le=24),
):
    return await monthly_code_mix_series(db, provider_id, months=months)


@router.get("/providers/{provider_id}/recommendation-summary")
async def recommendation_summary(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    """Single call for workbench header: trend scores + financial + peer headline."""
    end = date.today()
    start = end - timedelta(days=90)
    cur = await compute_provider_coding_stats(db, provider_id, start, end)
    prov = await db.get(Provider, provider_id)
    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    z = z_score(cur.intensity_proxy, peers)
    denials = await db.execute(
        select(func.coalesce(func.sum(Denial.amount), 0))
        .join(Claim, Claim.id == Denial.claim_id)
        .where(Claim.provider_id == provider_id)
    )
    denial_amt = denials.scalar() or Decimal("0")
    peer = await peer_comparison_enriched(db, provider_id, window_days=90)
    return {
        "provider_id": str(provider_id),
        "trend": _scores_dict(None, z, cur.intensity_proxy, cur.total_allowed, Decimal(str(denial_amt))),
        "peer": peer,
        "operational_focus": "coding_intensity_workbench",
    }


class InvestigationCreate(BaseModel):
    claim_id: UUID
    provider_id: UUID
    anomaly_analysis_id: UUID | None = None
    title: str = Field(min_length=3, max_length=500)


class InvestigationPatch(BaseModel):
    status: str | None = None
    reviewer_notes: str | None = None
    outcome: Literal["true_positive", "false_positive", "inconclusive"] | None = None
    linked_actions: list[dict] | None = None


@router.get("/investigations")
async def list_investigations(
    db: Annotated[AsyncSession, Depends(get_db)],
    user: CurrentUser,
    provider_id: UUID = Query(...),
    limit: int = Query(50, ge=1, le=200),
):
    _ = user
    rows = await list_cases_for_provider(db, provider_id, limit=limit)
    return {
        "items": [
            {
                "id": str(r.id),
                "claim_id": str(r.claim_id),
                "provider_id": str(r.provider_id),
                "anomaly_analysis_id": str(r.anomaly_analysis_id) if r.anomaly_analysis_id else None,
                "title": r.title,
                "status": r.status,
                "reviewer_notes": r.reviewer_notes,
                "outcome": r.outcome,
                "linked_actions": r.linked_actions or [],
                "opened_at": r.opened_at.isoformat(),
                "closed_at": r.closed_at.isoformat() if r.closed_at else None,
            }
            for r in rows
        ]
    }


@router.post("/investigations")
async def create_investigation(
    body: InvestigationCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: CurrentUser,
):
    row = await open_case(
        db,
        claim_id=body.claim_id,
        provider_id=body.provider_id,
        title=body.title,
        anomaly_analysis_id=body.anomaly_analysis_id,
        opened_by_user_id=user.id,
    )
    await db.commit()
    return {"id": str(row.id), "status": row.status}


@router.patch("/investigations/{case_id}")
async def patch_investigation(
    case_id: UUID,
    body: InvestigationPatch,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    row = await update_case(
        db,
        case_id,
        status=body.status,
        reviewer_notes=body.reviewer_notes,
        outcome=body.outcome,
        linked_actions=body.linked_actions,
    )
    if not row:
        raise HTTPException(404, "investigation not found")
    await db.commit()
    return {"ok": True, "id": str(row.id), "status": row.status}


@router.get("/policy-gaps")
async def policy_gaps(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = Query(30, ge=1, le=100),
):
    q = select(PolicyGapFinding).order_by(desc(PolicyGapFinding.policy_gap_score)).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "scenario_signature": r.scenario_signature,
                "occurrence_count": r.occurrence_count,
                "affected_claim_count": r.affected_claim_count,
                "policy_gap_score": float(r.policy_gap_score),
                "recommendation": r.recommendation,
                "business_rationale": r.business_rationale,
                "status": r.status,
                "evidence": r.evidence,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
            }
            for r in rows
        ]
    }


@router.get("/interventions/queue")
async def intervention_queue(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = Query(50, ge=1, le=200),
):
    q = (
        select(Recommendation)
        .where(
            or_(
                Recommendation.rec_type.startswith("coding_"),
                Recommendation.rec_type == "coding_peer_review",
            )
        )
        .order_by(desc(Recommendation.priority_score))
        .limit(limit)
    )
    rows = (await db.execute(q)).scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "title": r.title,
                "narrative": r.narrative,
                "rec_type": r.rec_type,
                "priority_score": float(r.priority_score),
                "confidence": float(r.confidence),
                "urgency": r.urgency,
                "owner_team": r.owner_team,
                "estimated_impact_usd": float(r.estimated_impact_usd)
                if r.estimated_impact_usd is not None
                else None,
                "impacted_metrics": r.impacted_metrics,
                "status": r.status,
                "provider_id": str(r.provider_id) if r.provider_id else None,
                "human_review_required": r.human_review_required,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.get("/reviews/history")
async def reviewer_decision_history(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = Query(50, ge=1, le=200),
):
    q = select(HITLReview).order_by(desc(HITLReview.decided_at)).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    return {
        "items": [
            {
                "recommendation_id": str(r.recommendation_id),
                "decision": r.decision,
                "decided_at": r.decided_at.isoformat(),
                "override_reason": r.override_reason,
            }
            for r in rows
        ]
    }


@router.get("/financial-impact/{provider_id}")
async def financial_impact_summary(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    end = date.today()
    start = end - timedelta(days=90)
    s = await compute_provider_coding_stats(db, provider_id, start, end)
    prov = await db.get(Provider, provider_id)
    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    peer_z = z_score(s.intensity_proxy, peers)
    denials = await db.execute(
        select(func.coalesce(func.sum(Denial.amount), 0))
        .join(Claim, Claim.id == Denial.claim_id)
        .where(Claim.provider_id == provider_id)
    )
    denial_amt = denials.scalar() or Decimal("0")
    exposure = max(
        0.0,
        float(s.total_allowed) * max(0.0, peer_z - 1.0) * 0.1,
    )
    return {
        "provider_id": str(provider_id),
        "total_allowed_current": str(s.total_allowed),
        "denial_exposure_approx": str(denial_amt),
        "peer_z_score": peer_z,
        "estimated_financial_exposure_usd": round(exposure, 2),
        "scores": _scores_dict(None, peer_z, s.intensity_proxy, s.total_allowed, Decimal(str(denial_amt))),
    }


@router.get("/outcomes/{intervention_id}")
async def outcome_tracker(
    intervention_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    q = (
        select(ActionOutcomeSnapshot)
        .where(ActionOutcomeSnapshot.intervention_id == intervention_id)
        .order_by(desc(ActionOutcomeSnapshot.measured_at))
    )
    rows = (await db.execute(q)).scalars().all()
    return {
        "intervention_id": str(intervention_id),
        "snapshots": [
            {
                "measured_at": r.measured_at.isoformat(),
                "denial_rate": float(r.denial_rate) if r.denial_rate is not None else None,
                "coding_intensity_proxy": float(r.coding_intensity_proxy) if r.coding_intensity_proxy else None,
                "reimbursement_total": str(r.reimbursement_total) if r.reimbursement_total else None,
                "metrics": r.metrics,
            }
            for r in rows
        ],
    }


@router.get("/explanations/{analysis_id}")
async def explanation_evidence_trace(
    analysis_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    row = await db.get(ClaimAnomalyAnalysis, analysis_id)
    if not row:
        raise HTTPException(404, "analysis not found")
    return {
        "analysis_id": str(row.id),
        "claim_id": str(row.claim_id),
        "rule_hits": row.rule_hits,
        "line_evaluations": row.line_evaluations,
        "statistical_scores": row.statistical_scores,
        "evidence_artifact_ids": row.evidence_artifact_ids or [],
    }


@router.get("/runs")
async def list_analysis_runs(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    provider_id: UUID | None = None,
    limit: int = Query(30, ge=1, le=100),
):
    q = select(CodingAnalysisRun)
    if provider_id:
        q = q.where(CodingAnalysisRun.provider_id == provider_id)
    q = q.order_by(desc(CodingAnalysisRun.started_at)).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    return {
        "items": [
            {
                "run_id": str(r.id),
                "claim_id": str(r.claim_id) if r.claim_id else None,
                "provider_id": str(r.provider_id),
                "status": r.status,
                "trigger_event_type": r.trigger_event_type,
                "composite_scores": r.composite_scores,
            }
            for r in rows
        ]
    }


@router.post("/runs/claim/{claim_id}")
async def trigger_claim_analysis(
    claim_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    trigger_event_type: str = "submitted",
):
    try:
        run = await run_coding_intelligence_for_claim(
            db, claim_id, trigger_event_type=trigger_event_type, correlation_id=None
        )
    except ValueError as e:
        if "claim not found" in str(e).lower():
            raise HTTPException(
                404,
                "No claim with this id exists in the database. Use GET "
                "/coding-intelligence/providers/{provider_id}/claims to list valid claim_id values, "
                "or re-seed the database if you expect fixed seed UUIDs.",
            ) from e
        raise
    await db.commit()
    return {"run_id": str(run.id), "status": run.status, "stage_states": run.stage_states}


@router.post("/recommendations/{rec_id}/lifecycle")
async def record_recommendation_lifecycle(
    rec_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: CurrentUser,
    action: str = Query(..., description="accepted | rejected | completed"),
    notes: str | None = None,
):
    if action not in ("accepted", "rejected", "completed"):
        raise HTTPException(400, "invalid action")
    ev = RecommendationLifecycleEvent(
        id=uuid4(),
        recommendation_id=rec_id,
        action=action,
        actor_id=user.id,
        notes=notes,
        created_at=datetime.now(timezone.utc),
    )
    db.add(ev)
    await db.commit()
    return {"ok": True, "event_id": str(ev.id)}
