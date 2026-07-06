"""Deterministic claim/line anomaly detection — rules + statistics only (no LLM)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import numpy as np
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_intensity import (
    compute_provider_coding_stats,
    peer_intensity_distribution,
    z_score,
)
from vigilant_platform.db.models import (
    Claim,
    ClaimAnomalyAnalysis,
    ClaimLine,
    Denial,
    ProcedureCode,
    Provider,
)


def _is_em_code(code: str | None) -> bool:
    if not code:
        return False
    c = code.replace(".", "")
    if len(c) < 5:
        return False
    return c.startswith("992") or c.startswith("993") or c.startswith("994")


def _line_allowed_per_unit(allowed: Decimal, units: Decimal) -> float:
    u = float(units) if units else 1.0
    return float(allowed) / max(u, 1e-9)


async def _load_claim_graph(db: AsyncSession, claim_id: UUID) -> Claim | None:
    q = (
        select(Claim)
        .where(Claim.id == claim_id)
        .options(selectinload(Claim.lines))
    )
    return (await db.execute(q)).scalar_one_or_none()


async def _provider_missing_dx_rate(
    db: AsyncSession,
    provider_id: UUID,
    start: date,
    end: date,
) -> float:
    """Fraction of claim lines in the window with no diagnosis codes (documentation gap pattern)."""
    q = (
        select(ClaimLine)
        .join(Claim, Claim.id == ClaimLine.claim_id)
        .where(
            Claim.provider_id == provider_id,
            Claim.service_from >= start,
            Claim.service_from <= end,
        )
    )
    lines = (await db.execute(q)).scalars().all()
    if not lines:
        return 0.0
    missing = sum(
        1
        for ln in lines
        if ln.diagnosis_ids is None or (isinstance(ln.diagnosis_ids, list) and len(ln.diagnosis_ids) == 0)
    )
    return missing / len(lines)


async def _recent_coding_related_denials(
    db: AsyncSession,
    provider_id: UUID,
    start: date,
    end: date,
) -> int:
    sub = select(Claim.id).where(
        Claim.provider_id == provider_id,
        Claim.service_from >= start,
        Claim.service_from <= end,
    )
    return int(
        await db.scalar(
            select(func.count(Denial.id)).where(
                Denial.claim_id.in_(sub),
                Denial.reason_code.in_(("CO50", "CO97", "B15")),
            )
        )
        or 0
    )


async def _procedure_map(db: AsyncSession, lines: list[ClaimLine]) -> dict[UUID, ProcedureCode]:
    ids = [ln.procedure_id for ln in lines if ln.procedure_id]
    if not ids:
        return {}
    r = await db.execute(select(ProcedureCode).where(ProcedureCode.id.in_(ids)))
    return {p.id: p for p in r.scalars().all()}


async def _provider_em_level_mix(db: AsyncSession, provider_id: UUID, days: int = 180) -> dict[str, float]:
    """Share of E&M lines by code family (99213 vs 99214/15) for escalation detection."""
    end = date.today()
    start = end - timedelta(days=days)
    q = (
        select(ProcedureCode.code, func.count(ClaimLine.id))
        .join(Claim, Claim.id == ClaimLine.claim_id)
        .join(ProcedureCode, ProcedureCode.id == ClaimLine.procedure_id)
        .where(
            Claim.provider_id == provider_id,
            Claim.service_from >= start,
            Claim.service_from <= end,
        )
        .group_by(ProcedureCode.code)
    )
    rows = (await db.execute(q)).all()
    buckets = {"99213_band": 0, "99214_up": 0, "other": 0}
    total = 0
    for code, cnt in rows:
        if not _is_em_code(code):
            continue
        c = code.replace(".", "")
        n = int(cnt)
        total += n
        if c.startswith("99213") or c.startswith("99212") or c.startswith("99211"):
            buckets["99213_band"] += n
        elif c.startswith("99214") or c.startswith("99215"):
            buckets["99214_up"] += n
        else:
            buckets["other"] += n
    if total == 0:
        return {"99213_band": 0.0, "99214_up": 0.0, "other": 0.0, "escalation_ratio": 0.0}
    er = buckets["99214_up"] / total
    return {
        "99213_band": buckets["99213_band"] / total,
        "99214_up": buckets["99214_up"] / total,
        "other": buckets["other"] / total,
        "escalation_ratio": er,
    }


def _evaluate_line(
    line: ClaimLine,
    proc: ProcedureCode | None,
    facility_pos: str | None,
) -> dict[str, Any]:
    code = proc.code if proc else None
    flags: list[str] = []
    line_score = 0.0
    mods = line.modifiers or []
    units = float(line.units) if line.units else 1.0
    apu = _line_allowed_per_unit(line.allowed, line.units)

    # Units inflation (E&M typically 1 unit)
    if _is_em_code(code) and units > 1.25:
        flags.append("em_units_gt1")
        line_score = max(line_score, min(95.0, 40.0 + (units - 1.0) * 35.0))

    # Modifier-driven reimbursement patterns
    if mods and any(m in ("25", "59", "XE", "XP") for m in mods):
        if apu > 350:
            flags.append("modifier_high_allowed")
            line_score = max(line_score, 55.0)

    # Dx–proc documentation gap (simplified)
    dx = line.diagnosis_ids
    if dx is None or (isinstance(dx, list) and len(dx) == 0):
        flags.append("missing_dx_on_line")
        line_score = max(line_score, 35.0)

    # POS / site-of-care shift vs facility default
    if line.place_of_service and facility_pos and line.place_of_service != facility_pos:
        flags.append("pos_vs_facility_mismatch")
        line_score = max(line_score, 45.0)

    # Abnormal allowed per unit vs typical E&M bands (static bands — replace with fee schedule in prod)
    if _is_em_code(code):
        c = (code or "").replace(".", "")
        if c.startswith("99213") and apu > 420:
            flags.append("em_allowed_high_for_level")
            line_score = max(line_score, 50.0)
        if c.startswith("99214") and apu > 650:
            flags.append("em_allowed_high_for_level")
            line_score = max(line_score, 58.0)
        if c.startswith("99215") and apu > 720:
            flags.append("em_high_level_billing")
            line_score = max(line_score, 62.0)

    # Site-of-care: OP POS (11) billed with hospital outpatient context (often higher than office)
    if line.place_of_service == "22" and apu > 400:
        flags.append("hospital_outpatient_high_intensity")

    return {
        "line_number": line.line_number,
        "procedure_code": code,
        "flags": flags,
        "line_score": round(line_score, 2),
        "allowed_per_unit": round(apu, 2),
        "units": units,
        "modifiers": mods,
        "place_of_service": line.place_of_service,
    }


def _merge_rule_hits(line_results: list[dict[str, Any]]) -> dict[str, Any]:
    code_inflation: list[dict[str, Any]] = []
    units_anomalies: list[dict[str, Any]] = []
    modifier_anomalies: list[dict[str, Any]] = []
    dx_proc: list[dict[str, Any]] = []
    pos_shift: list[dict[str, Any]] = []
    reimbursement_jump: list[dict[str, Any]] = []

    for lr in line_results:
        for f in lr.get("flags", []):
            if f == "em_units_gt1":
                units_anomalies.append({"line": lr["line_number"], "rule": "em_units_gt1", "severity": "high"})
            elif f == "modifier_high_allowed":
                modifier_anomalies.append({"line": lr["line_number"], "rule": "modifier_high_allowed"})
            elif f == "missing_dx_on_line":
                dx_proc.append({"line": lr["line_number"], "rule": "missing_dx_on_line"})
            elif f == "pos_vs_facility_mismatch":
                pos_shift.append({"line": lr["line_number"], "rule": "pos_vs_facility_mismatch"})
            elif f == "em_allowed_high_for_level":
                code_inflation.append({"line": lr["line_number"], "rule": "em_allowed_high_for_level"})
                reimbursement_jump.append({"line": lr["line_number"], "rule": "allowed_per_unit_high"})
            elif f == "em_high_level_billing":
                code_inflation.append({"line": lr["line_number"], "rule": "em_high_level_billing"})
            elif f == "hospital_outpatient_high_intensity":
                pos_shift.append({"line": lr["line_number"], "rule": "hospital_outpatient_high_intensity"})

    return {
        "code_inflation": code_inflation,
        "units_anomalies": units_anomalies,
        "modifier_anomalies": modifier_anomalies,
        "dx_proc": dx_proc,
        "pos_shift": pos_shift,
        "reimbursement_jump": reimbursement_jump,
    }


async def analyze_claim(
    db: AsyncSession,
    claim_id: UUID,
    *,
    analysis_version: str = "v2",
) -> ClaimAnomalyAnalysis:
    """
    Run full deterministic analysis for a claim and persist a new ClaimAnomalyAnalysis row.
    """
    claim = await _load_claim_graph(db, claim_id)
    if not claim:
        raise ValueError(f"claim {claim_id} not found")

    facility_pos = None
    if claim.raw_metadata and isinstance(claim.raw_metadata, dict):
        facility_pos = claim.raw_metadata.get("facility_place_of_service")

    procs = await _procedure_map(db, list(claim.lines))
    line_results: list[dict[str, Any]] = []
    for line in sorted(claim.lines, key=lambda x: x.line_number):
        proc = procs.get(line.procedure_id) if line.procedure_id else None
        line_results.append(_evaluate_line(line, proc, facility_pos))

    rule_hits = _merge_rule_hits(line_results)
    line_scores = [lr["line_score"] for lr in line_results]
    base = max(line_scores) if line_scores else 0.0

    # Institutional / DRG (upcoding DRG shift — rules heuristic)
    if claim.claim_type == "INST" and claim.drg_id is not None:
        rule_hits["drg_institutional"] = [
            {
                "rule": "institutional_drg_present",
                "note": "Review DRG relative weight vs clinical course",
            }
        ]
    else:
        rule_hits["drg_institutional"] = []

    # Provider peer context (last 90d)
    end = date.today()
    start = end - timedelta(days=90)
    stats = await compute_provider_coding_stats(db, claim.provider_id, start, end)
    prov = await db.get(Provider, claim.provider_id)
    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    peer_z = z_score(stats.intensity_proxy, peers)
    em_mix = await _provider_em_level_mix(db, claim.provider_id)

    # Reimbursement vs utilization (allowed per unit vs peer median; low unit count)
    total_units = sum(float(ln.units or 1) for ln in claim.lines) or 1.0
    ru_lift = float(claim.total_allowed or 0) / total_units
    peer_median_pre = float(np.median(peers)) if peers.size else ru_lift
    if peers.size and ru_lift > peer_median_pre * 1.35 and total_units <= float(len(claim.lines)) * 2:
        rule_hits["reimbursement_without_utilization_lift"] = [
            {"rule": "allowed_per_unit_high_vs_peer_volume", "severity": "medium"}
        ]
    else:
        rule_hits["reimbursement_without_utilization_lift"] = []

    doc_pattern = await _provider_missing_dx_rate(db, claim.provider_id, start, end)
    if doc_pattern >= 0.15:
        rule_hits["documentation_mismatch_pattern"] = [
            {"rule": "missing_dx_on_lines_across_claims", "share": round(doc_pattern, 4)}
        ]
    else:
        rule_hits["documentation_mismatch_pattern"] = []

    # Reimbursement jump at claim level vs prior rolling mean (same provider)
    prior_end = start - timedelta(days=1)
    prior_start = prior_end - timedelta(days=90)
    prior_stats = await compute_provider_coding_stats(db, claim.provider_id, prior_start, prior_end)
    cur_allowed = float(claim.total_allowed or 0)
    peer_median = float(np.median(peers)) if peers.size else stats.intensity_proxy
    reimb_inf = 0.0
    if peer_median > 1e-9:
        reimb_inf = max(0.0, min(100.0, (cur_allowed / max(len(claim.lines), 1)) / peer_median * 25.0))

    prior_intensity = (
        float(prior_stats.total_allowed) / float(prior_stats.total_units or 1)
        if prior_stats.total_units
        else stats.intensity_proxy
    )
    cur_intensity = float(stats.total_allowed) / float(stats.total_units or 1) if stats.total_units else stats.intensity_proxy
    if prior_intensity > 1e-9:
        reimb_inf = max(reimb_inf, min(100.0, abs(cur_intensity - prior_intensity) / prior_intensity * 50.0))

    # Pattern vs one-off: repeated similar line scores in last 90d
    similar_count = await db.scalar(
        select(func.count(ClaimAnomalyAnalysis.id))
        .where(
            ClaimAnomalyAnalysis.provider_id == claim.provider_id,
            ClaimAnomalyAnalysis.analyzed_at >= datetime.now(timezone.utc) - timedelta(days=90),
            ClaimAnomalyAnalysis.claim_suspicion_score >= Decimal("40"),
        )
    ) or 0
    pattern_vs_oneoff = "repeated" if similar_count >= 2 else "isolated"

    provider_suspicion = max(0.0, min(100.0, 50.0 + peer_z * 15.0))
    claim_coding_intensity = max(0.0, min(100.0, base * 0.85 + abs(peer_z) * 10.0))
    peer_deviation = max(0.0, min(100.0, abs(peer_z) * 25.0))
    anomaly_confidence = max(
        0.0,
        min(
            100.0,
            15.0 * len({f for lr in line_results for f in lr.get("flags", [])}) + 10.0 * (1.0 if peer_z > 1.5 else 0.0),
        ),
    )
    financial_impact = max(0.0, min(100.0, cur_allowed / 1000.0 * 0.5 + peer_deviation * 0.35))
    severity = max(
        claim_coding_intensity,
        provider_suspicion,
        peer_deviation * 0.9,
        anomaly_confidence * 0.8,
    )

    den_ct = await _recent_coding_related_denials(db, claim.provider_id, start, end)

    root_causes: list[str] = []
    if rule_hits["units_anomalies"]:
        root_causes.append("possible_units_inflation_or_unbundling")
    if rule_hits["modifier_anomalies"]:
        root_causes.append("rcm_modifier_or_edit_behavior")
    if rule_hits["dx_proc"]:
        root_causes.append("documentation_gap_or_incomplete_dx")
    if rule_hits["pos_shift"]:
        root_causes.append("site_of_care_or_pos_shift_reimbursement")
    if rule_hits.get("drg_institutional"):
        root_causes.append("possible_inpatient_drg_upcoding_or_misclassification")
    if rule_hits.get("reimbursement_without_utilization_lift"):
        root_causes.append("reimbursement_rise_without_proportional_utilization")
    if rule_hits.get("documentation_mismatch_pattern"):
        root_causes.append("documentation_gap_pattern_across_claims")
    if abs(peer_z) >= 2.0:
        root_causes.append("peer_abnormal_coding_intensity")
    if em_mix.get("escalation_ratio", 0) > 0.45:
        root_causes.append("repeated_escalation_to_higher_em_levels")
    if den_ct >= 1:
        root_causes.append("policy_gap_or_payer_edit_denials")
    if similar_count >= 3:
        root_causes.append("ehr_template_or_copy_forward_pattern")
    if 0 < peer_z < 1.2 and em_mix.get("escalation_ratio", 0) > 0.3:
        root_causes.append("legitimate_complexity_change_candidate")
    if not root_causes:
        root_causes.append("no_major_coding_risk_flagged")

    claim_suspicion = max(base, claim_coding_intensity, provider_suspicion * 0.6)

    statistical_scores: dict[str, Any] = {
        "claim_coding_intensity_score": round(claim_coding_intensity, 2),
        "provider_coding_intensity_score": round(provider_suspicion, 2),
        "reimbursement_inflation_score": round(reimb_inf, 2),
        "peer_deviation_score": round(peer_deviation, 2),
        "anomaly_confidence_score": round(anomaly_confidence, 2),
        "financial_impact_score": round(financial_impact, 2),
        "severity_score": round(severity, 2),
        "peer_z_score": round(peer_z, 4),
        "pattern_vs_oneoff": pattern_vs_oneoff,
        "em_level_mix": em_mix,
        "line_score_mean": float(np.mean(line_scores)) if line_scores else 0.0,
        "line_score_max": float(np.max(line_scores)) if line_scores else 0.0,
        "line_score_std": float(np.std(line_scores, ddof=1)) if len(line_scores) > 1 else 0.0,
        "root_cause_hypotheses": root_causes,
    }

    row = ClaimAnomalyAnalysis(
        id=uuid4(),
        claim_id=claim_id,
        provider_id=claim.provider_id,
        analyzed_at=datetime.now(timezone.utc),
        claim_suspicion_score=Decimal(str(round(min(100.0, claim_suspicion), 4))),
        provider_suspicion_score=Decimal(str(round(provider_suspicion, 4))),
        rule_hits=rule_hits,
        line_evaluations=line_results,
        statistical_scores=statistical_scores,
        analysis_version=analysis_version,
    )
    db.add(row)
    await db.flush()
    return row
