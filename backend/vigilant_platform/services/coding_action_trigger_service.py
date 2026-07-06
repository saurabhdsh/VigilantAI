"""Next-best coding actions from deterministic scores (no LLM)."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Claim, ClaimAnomalyAnalysis, Recommendation


def _pick_action_type(scores: dict[str, Any], rule_hits: dict[str, Any]) -> str:
    sev = float(scores.get("severity_score") or 0)
    fin = float(scores.get("financial_impact_score") or 0)
    peer = float(scores.get("peer_deviation_score") or 0)
    if sev >= 85 or fin >= 80:
        return "coding_siu_escalation"
    if peer >= 70 and sev >= 65:
        return "coding_prepay_review"
    if rule_hits.get("policy_gap_candidates"):
        return "coding_policy_review"
    if sev >= 70:
        return "coding_targeted_audit"
    if fin >= 55 or peer >= 55:
        return "coding_provider_outreach"
    if sev >= 50:
        return "coding_education"
    return "coding_monitor"


def _claim_key(rec: Recommendation) -> str:
    metrics = rec.impacted_metrics or {}
    claim_id = metrics.get("claim_id")
    if claim_id:
        return str(claim_id)
    title = rec.title or ""
    if " — claim " in title:
        return title.rsplit(" — claim ", 1)[-1].strip()
    return ""


def _group_key(rec: Recommendation) -> tuple[str, str, str]:
    return (str(rec.provider_id), rec.rec_type, _claim_key(rec))


async def dedupe_pending_coding_actions(
    db: AsyncSession,
    *,
    provider_id: UUID | None = None,
) -> int:
    """Collapse duplicate pending coding_* recommendations for the same provider/claim/action."""
    q = select(Recommendation).where(
        Recommendation.status == "pending",
        Recommendation.rec_type.like("coding_%"),
    )
    if provider_id is not None:
        q = q.where(Recommendation.provider_id == provider_id)
    rows = (await db.execute(q.order_by(Recommendation.priority_score.desc()))).scalars().all()

    groups: dict[tuple[str, str, str], list[Recommendation]] = {}
    for rec in rows:
        key = _group_key(rec)
        if not key[2]:
            continue
        groups.setdefault(key, []).append(rec)

    removed = 0
    for group in groups.values():
        if len(group) <= 1:
            continue
        keep = group[0]
        for dup in group[1:]:
            _merge_analysis_evidence(keep, [dup])
            await db.delete(dup)
            removed += 1
    if removed:
        await db.flush()
    return removed


def _merge_analysis_evidence(keep: Recommendation, merged: list[Recommendation]) -> None:
    evidence = list(keep.evidence_ids or [])
    for rec in merged:
        for eid in rec.evidence_ids or []:
            if eid not in evidence:
                evidence.append(eid)
    keep.evidence_ids = evidence or None


async def _find_pending_action(
    db: AsyncSession,
    *,
    provider_id: UUID,
    rec_type: str,
    claim_id: UUID,
) -> Recommendation | None:
    rows = (
        await db.execute(
            select(Recommendation)
            .where(
                Recommendation.provider_id == provider_id,
                Recommendation.rec_type == rec_type,
                Recommendation.status == "pending",
            )
            .order_by(Recommendation.priority_score.desc())
            .limit(50)
        )
    ).scalars()
    claim_key = str(claim_id)
    for rec in rows:
        if _claim_key(rec) == claim_key:
            return rec
    return None


async def trigger_actions_from_analysis(
    db: AsyncSession,
    analysis: ClaimAnomalyAnalysis,
    *,
    min_severity: float = 52.0,
) -> Recommendation | None:
    scores = analysis.statistical_scores or {}
    sev = float(scores.get("severity_score") or 0)
    if sev < min_severity:
        return None

    await dedupe_pending_coding_actions(db, provider_id=analysis.provider_id)

    claim = await db.get(Claim, analysis.claim_id)
    title_claim = claim.claim_number if claim else str(analysis.claim_id)

    rh = analysis.rule_hits or {}
    policy_gap_candidates = bool(rh.get("dx_proc")) and float(scores.get("peer_deviation_score") or 0) > 45
    augmented_hits = {**rh, "policy_gap_candidates": policy_gap_candidates}

    rec_type = _pick_action_type(scores, augmented_hits)
    existing = await _find_pending_action(
        db,
        provider_id=analysis.provider_id,
        rec_type=rec_type,
        claim_id=analysis.claim_id,
    )
    if existing:
        new_priority = Decimal(
            str(min(99.9, max(40.0, sev + float(scores.get("financial_impact_score") or 0) * 0.15)))
        )
        if new_priority > existing.priority_score:
            existing.priority_score = new_priority
        evidence = list(existing.evidence_ids or [])
        aid = str(analysis.id)
        if aid not in evidence:
            evidence.append(aid)
        existing.evidence_ids = evidence
        existing.impacted_metrics = {
            **(existing.impacted_metrics or {}),
            "severity_score": sev,
            "analysis_id": aid,
            "claim_id": str(analysis.claim_id),
        }
        await db.flush()
        return existing

    narrative = (
        f"Deterministic trigger from coding analysis {analysis.id}: severity={sev:.1f}, "
        f"peer_deviation={scores.get('peer_deviation_score')}, financial={scores.get('financial_impact_score')}."
    )

    priority = Decimal(str(min(99.9, max(40.0, sev + float(scores.get("financial_impact_score") or 0) * 0.15))))
    conf = Decimal(str(min(0.99, 0.55 + float(scores.get("anomaly_confidence_score") or 0) / 250.0)))

    rec = Recommendation(
        id=uuid4(),
        title=f"Coding action: {rec_type.replace('coding_', '').replace('_', ' ')} — claim {title_claim}",
        narrative=narrative,
        rec_type=rec_type,
        provider_id=analysis.provider_id,
        priority_score=priority,
        confidence=conf,
        urgency="high" if sev >= 75 else "medium",
        owner_team="coding_integrity",
        estimated_impact_usd=Decimal(str(round(float(scores.get("financial_impact_score") or 0) * 1200.0, 2))),
        impacted_metrics={
            "severity_score": sev,
            "analysis_id": str(analysis.id),
            "claim_id": str(analysis.claim_id),
        },
        evidence_ids=[str(analysis.id)],
        agent_trace={"engine": "coding_action_trigger_service", "deterministic": True},
        human_review_required=sev >= 68.0,
        status="pending",
        created_at=datetime.now(timezone.utc),
    )
    db.add(rec)
    await db.flush()
    return rec


async def count_recent_similar_recs(db: AsyncSession, provider_id: UUID, rec_type_prefix: str = "coding_") -> int:
    q = select(func.count(Recommendation.id)).where(
        Recommendation.provider_id == provider_id,
        Recommendation.rec_type.startswith(rec_type_prefix),
    )
    return int(await db.scalar(q) or 0)
