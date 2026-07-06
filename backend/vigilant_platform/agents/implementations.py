"""Concrete agents — invoke analytics + knowledge; append evidence rows."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.agents.base import AgentContext, AgentResult
from vigilant_platform.agents.registry import register
from vigilant_platform.analytics.coding_intensity import (
    compute_provider_coding_stats,
    peer_intensity_distribution,
    z_score,
)
from vigilant_platform.analytics.network import benchmark_gap, network_summary_for_provider
from vigilant_platform.db.models import Benchmark, EvidenceArtifact, Provider


async def _save_evidence(
    db: AsyncSession, kind: str, payload: dict[str, Any], reference: str | None = None
) -> UUID:
    ev = EvidenceArtifact(
        kind=kind,
        reference=reference,
        payload=payload,
        created_at=datetime.now(timezone.utc),
    )
    db.add(ev)
    await db.flush()
    return ev.id


@register("coding_intensity_analysis_agent")
async def coding_intensity_analysis_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    db: AsyncSession = ctx.db
    pid = UUID(params["provider_id"])
    end = date.fromisoformat(params.get("window_end", date.today().isoformat()))
    start = end - timedelta(days=int(params.get("window_days", 90)))
    prior_end = start - timedelta(days=1)
    prior_start = prior_end - timedelta(days=int(params.get("window_days", 90)))
    stats_c = await compute_provider_coding_stats(db, pid, start, end)
    stats_p = await compute_provider_coding_stats(db, pid, prior_start, prior_end)
    prov = await db.get(Provider, pid)
    spec_id = prov.specialty_id if prov else None
    peers, _ids = await peer_intensity_distribution(db, spec_id, start, end)

    z = z_score(stats_c.intensity_proxy, peers)
    ev = await _save_evidence(
        db,
        "coding_peer_stats",
        {"z_score": z, "intensity": stats_c.intensity_proxy, "peer_count": int(peers.size)},
    )
    await db.commit()
    return AgentResult(
        agent_name="coding_intensity_analysis_agent",
        output={
            "intensity_current": stats_c.intensity_proxy,
            "intensity_prior_period": stats_p.intensity_proxy,
            "peer_z_score": z,
        },
        evidence_ids=[ev],
        confidence=min(1.0, abs(z) / 5.0),
        log_entry={"provider_id": str(pid)},
    )


@register("root_cause_analysis_agent")
async def root_cause_analysis_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    """Rule-based RCA template — LLM may add narrative in synthesis step only."""
    coding = params.get("coding") or {}
    signals = params.get("signals") or {
        "peer_z_score": float(coding.get("peer_z_score", 0)),
        "in_network_pct": float(params.get("in_network_pct", 1.0)),
        "friction_score": float(params.get("friction_score", 0)),
    }
    hypotheses = []
    if signals.get("peer_z_score", 0) > 2:
        hypotheses.append(
            {"cause": "coding_mix_shift_vs_peers", "weight": 0.4}
        )
    if signals.get("in_network_pct", 1.0) < 0.85:
        hypotheses.append({"cause": "network_leakage", "weight": 0.25})
    if signals.get("friction_score", 0) > 0.6:
        hypotheses.append({"cause": "operational_friction_digital_gap", "weight": 0.2})
    ev = await _save_evidence(ctx.db, "rca_hypotheses", {"hypotheses": hypotheses})
    await ctx.db.commit()
    return AgentResult(
        agent_name="root_cause_analysis_agent",
        output={"hypotheses": hypotheses},
        evidence_ids=[ev],
        confidence=0.7,
    )


@register("cost_impact_estimation_agent")
async def cost_impact_estimation_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    coding = params.get("coding") or {}
    allowed_delta = float(
        params.get("allowed_delta", abs(float(coding.get("intensity_current", 0)) - float(coding.get("intensity_prior_period", 0))))
    )
    est = allowed_delta * float(params.get("volume_multiplier", 1.2))
    ev = await _save_evidence(ctx.db, "cost_impact", {"estimated_annualized_usd": est})
    await ctx.db.commit()
    return AgentResult(
        agent_name="cost_impact_estimation_agent",
        output={"estimated_impact_usd": est},
        evidence_ids=[ev],
        confidence=0.65,
    )


@register("compliance_guardrail_agent")
async def compliance_guardrail_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    blocked = params.get("sensitive_escalation", False)
    return AgentResult(
        agent_name="compliance_guardrail_agent",
        output={"allow": not blocked, "requires_hitl": True},
        confidence=1.0,
    )


@register("network_mix_analysis_agent")
async def network_mix_analysis_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    db: AsyncSession = ctx.db
    pid = UUID(params["provider_id"])
    end = date.fromisoformat(params["window_end"])
    start = end - timedelta(days=90)
    summary = await network_summary_for_provider(db, pid, start, end)
    bench = await db.execute(
        select(Benchmark).where(
            Benchmark.metric_key == "in_network_target_pct",
            Benchmark.segment == "default",
        )
    )
    b = bench.scalar_one_or_none()
    gap = benchmark_gap(summary.in_network_pct, float(b.value)) if b else None
    ev = await _save_evidence(
        db,
        "network_mix",
        {
            "in_network_pct": summary.in_network_pct,
            "ip_op_ratio": summary.ip_op_ratio,
            "site_of_care_mix": summary.site_of_care_mix,
            "benchmark_gap_pct": gap,
        },
    )
    await db.commit()
    return AgentResult(
        agent_name="network_mix_analysis_agent",
        output={"summary": summary.__dict__, "benchmark_gap_pct": gap},
        evidence_ids=[ev],
        confidence=0.75,
    )


@register("digital_adoption_analysis_agent")
async def digital_adoption_analysis_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    from vigilant_platform.analytics.digital import digital_propensity, interaction_counts

    db: AsyncSession = ctx.db
    pid = UUID(params["provider_id"])
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=90)
    prof = await interaction_counts(db, pid, start, end)
    prop = digital_propensity(prof)
    ev = await _save_evidence(
        db,
        "digital_profile",
        {"profile": prof.__dict__, "digital_propensity": prop},
    )
    await db.commit()
    return AgentResult(
        agent_name="digital_adoption_analysis_agent",
        output={"propensity": prop, "friction_score": prof.friction_score},
        evidence_ids=[ev],
        confidence=0.7,
    )


@register("explanation_traceability_agent")
async def explanation_traceability_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    """Bundles trace for UI — no LLM required."""
    ev_ids = params.get("evidence_ids") or []
    bundle = {
        "agents": params.get("contributing_agents", []),
        "evidence_ids": [str(e) for e in ev_ids],
        "policy_versions": params.get("policy_versions", []),
    }
    ev = await _save_evidence(ctx.db, "explanation_bundle", bundle)
    await ctx.db.commit()
    return AgentResult(
        agent_name="explanation_traceability_agent",
        output=bundle,
        evidence_ids=[ev],
        confidence=1.0,
    )


@register("coding_shift_detection_agent")
async def coding_shift_detection_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    shift = float(params.get("shift_pct", 0))
    severity = "high" if shift >= 10 else "medium" if shift >= 4 else "low"
    ev = await _save_evidence(ctx.db, "coding_shift_detection", {"shift_pct": shift, "severity": severity})
    await ctx.db.commit()
    return AgentResult(
        agent_name="coding_shift_detection_agent",
        output={"shift_pct": shift, "severity": severity},
        evidence_ids=[ev],
        confidence=0.8,
    )


@register("peer_comparison_agent")
async def peer_comparison_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    provider_score = float(params.get("provider_score", 0))
    peer_score = float(params.get("peer_score", 0))
    deviation = provider_score - peer_score
    ev = await _save_evidence(
        ctx.db,
        "peer_comparison",
        {"provider_score": provider_score, "peer_score": peer_score, "deviation": deviation},
    )
    await ctx.db.commit()
    return AgentResult(
        agent_name="peer_comparison_agent",
        output={"peer_deviation": deviation},
        evidence_ids=[ev],
        confidence=0.8,
    )


@register("financial_exposure_agent")
async def financial_exposure_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    paid_exposure = float(params.get("paid_exposure", 0))
    denial_exposure = float(params.get("denial_exposure", 0))
    total = paid_exposure + denial_exposure
    ev = await _save_evidence(
        ctx.db,
        "financial_exposure",
        {
            "paid_exposure": paid_exposure,
            "denial_exposure": denial_exposure,
            "total_exposure": total,
        },
    )
    await ctx.db.commit()
    return AgentResult(
        agent_name="financial_exposure_agent",
        output={"total_exposure": total},
        evidence_ids=[ev],
        confidence=0.75,
    )


@register("explainability_agent")
async def explainability_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    plain = str(params.get("plain_english", "No explanation generated."))
    ev = await _save_evidence(ctx.db, "coding_shift_explainability", {"plain_english": plain})
    await ctx.db.commit()
    return AgentResult(
        agent_name="explainability_agent",
        output={"plain_english": plain},
        evidence_ids=[ev],
        confidence=0.7,
    )


@register("case_creation_agent")
async def case_creation_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    case_hint = {
        "provider_id": params.get("provider_id"),
        "severity": params.get("severity"),
        "exposure": params.get("exposure"),
    }
    ev = await _save_evidence(ctx.db, "case_creation_hint", case_hint)
    await ctx.db.commit()
    return AgentResult(
        agent_name="case_creation_agent",
        output={"ready_for_case_creation": True, "case_hint": case_hint},
        evidence_ids=[ev],
        confidence=0.7,
    )


@register("governance_agent")
async def governance_agent(ctx: AgentContext, params: dict[str, Any]) -> AgentResult:
    payload = {
        "post_pay_only": True,
        "claim_denial_actions": False,
        "review_notes": params.get("review_notes"),
    }
    ev = await _save_evidence(ctx.db, "governance_guardrail", payload)
    await ctx.db.commit()
    return AgentResult(
        agent_name="governance_agent",
        output=payload,
        evidence_ids=[ev],
        confidence=1.0,
    )


# Import implementations to populate registry side effects
def load_all_agents() -> None:
    """Call import side effects — agents self-register."""
    pass
