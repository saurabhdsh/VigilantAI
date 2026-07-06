"""AI-assisted network management interventions — evidence-grounded."""

from __future__ import annotations

import logging
from datetime import date, timedelta
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

import vigilant_platform.agents.implementations  # noqa: F401 — register agents
from vigilant_platform.agents.base import AgentContext
from vigilant_platform.agents.registry import get_agent
from vigilant_platform.analytics.network import build_network_dashboard
from vigilant_platform.db.models import Recommendation
from vigilant_platform.services.llm.llm_router import get_llm_router

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are the Vigilant AI network management advisor for healthcare payers.

Rules (strict):
- Use ONLY the network evidence bundle below. Do not invent dollars, percentages, or provider facts.
- Recommend practical network management levers: steerage, tier messaging, prior auth routing, education, contract review.
- Output plain text (no Markdown): short executive summary, then numbered intervention levers with priority (high/medium/low).
- If data is thin, state what is missing without fabricating numbers.
"""


def _template_interventions(dashboard: dict[str, Any], recs: list[dict]) -> dict[str, Any]:
    inn = float(dashboard.get("in_network_pct") or 0)
    target = float(dashboard.get("in_network_target_pct") or 0.92)
    gap = float(dashboard.get("in_network_gap_pct") or 0)
    steerage = dashboard.get("steerage") or {}
    peers = dashboard.get("peer_comparison") or {}
    mix = dashboard.get("site_of_care_mix") or {}

    levers: list[dict[str, str]] = []
    if inn < target:
        levers.append(
            {
                "priority": "high",
                "title": "Close in-network utilization gap",
                "detail": (
                    f"In-network {inn * 100:.1f}% vs target {target * 100:.1f}% "
                    f"(gap {gap:+.1f}%). Focus steerage on high OON exposure."
                ),
            }
        )
    op_share = mix.get("OP", 0)
    peer_op = (peers.get("peer_cohort") or {}).get("median_op_share")
    if peer_op is not None and op_share > peer_op + 0.08:
        levers.append(
            {
                "priority": "medium",
                "title": "Site-of-care steerage for outpatient volume",
                "detail": (
                    f"OP share {op_share * 100:.1f}% exceeds peer median {peer_op * 100:.1f}%. "
                    "Evaluate ASC routing and tiered network messaging."
                ),
            }
        )
    if steerage.get("estimated_steerage_usd"):
        levers.append(
            {
                "priority": "high",
                "title": "Quantified steerage opportunity",
                "detail": (
                    f"Estimated steerage opportunity ${steerage['estimated_steerage_usd']:,.0f} "
                    f"with OON exposure ${steerage.get('oon_exposure_usd', 0):,.0f}."
                ),
            }
        )
    for r in recs[:3]:
        levers.append(
            {
                "priority": "medium",
                "title": r.get("title", "Network recommendation"),
                "detail": r.get("narrative") or f"Queued rec_type={r.get('rec_type', '')}.",
            }
        )
    if not levers:
        levers.append(
            {
                "priority": "low",
                "title": "Maintain network performance",
                "detail": "Metrics are within target bands; continue monitoring monthly trends.",
            }
        )

    summary = (
        f"Network performance index {dashboard.get('network_performance_index', 'n/a')}. "
        f"In-network utilization {inn * 100:.1f}% with {len(recs)} pending network recommendations."
    )
    return {
        "executive_summary": summary,
        "intervention_levers": levers,
        "llm": False,
        "provider": None,
        "model": None,
    }


def _format_evidence(dashboard: dict[str, Any], recs: list[dict]) -> str:
    lines = [
        "## Network evidence bundle",
        f"- Provider id: {dashboard.get('provider_id')}",
        f"- Window: {dashboard.get('window')}",
        f"- In-network pct: {dashboard.get('in_network_pct')}",
        f"- Target in-network pct: {dashboard.get('in_network_target_pct')}",
        f"- In-network gap pct: {dashboard.get('in_network_gap_pct')}",
        f"- IP/OP ratio: {dashboard.get('ip_op_ratio')}",
        f"- Network performance index: {dashboard.get('network_performance_index')}",
        f"- Site of care mix: {dashboard.get('site_of_care_mix')}",
        f"- Steerage: {dashboard.get('steerage')}",
        f"- Peer comparison: {dashboard.get('peer_comparison')}",
        f"- Cost metrics: {dashboard.get('cost_metrics')}",
        f"- Contract context: {dashboard.get('contract_context')}",
        f"- Top OON claims: {dashboard.get('operational', {}).get('top_out_of_network_claims')}",
    ]
    if recs:
        lines.append("## Pending network recommendations")
        for r in recs:
            lines.append(
                f"  - [{r.get('rec_type')}] {r.get('title')} "
                f"(priority {r.get('priority_score')}, impact {r.get('estimated_impact_usd')})"
            )
    else:
        lines.append("- No pending network recommendations loaded.")
    return "\n".join(lines)


async def _load_network_recommendations(
    db: AsyncSession, provider_id: UUID | None, *, limit: int = 12
) -> list[dict[str, Any]]:
    q = (
        select(Recommendation)
        .where(Recommendation.rec_type.like("network%"), Recommendation.status == "pending")
        .order_by(desc(Recommendation.priority_score))
        .limit(limit)
    )
    if provider_id:
        q = (
            select(Recommendation)
            .where(
                Recommendation.rec_type.like("network%"),
                Recommendation.status == "pending",
                Recommendation.provider_id == provider_id,
            )
            .order_by(desc(Recommendation.priority_score))
            .limit(limit)
        )
    rows = (await db.execute(q)).scalars().all()
    return [
        {
            "id": str(r.id),
            "title": r.title,
            "narrative": r.narrative,
            "rec_type": r.rec_type,
            "priority_score": float(r.priority_score),
            "urgency": r.urgency,
            "owner_team": r.owner_team,
            "estimated_impact_usd": str(r.estimated_impact_usd) if r.estimated_impact_usd else None,
            "agent_trace": r.agent_trace,
            "human_review_required": r.human_review_required,
        }
        for r in rows
    ]


async def generate_network_interventions(
    db: AsyncSession,
    provider_id: UUID,
    *,
    window_days: int = 90,
    llm_provider: str | None = None,
) -> dict[str, Any]:
    end = date.today()
    start = end - timedelta(days=window_days)
    dashboard = await build_network_dashboard(db, provider_id, start, end)
    recs = await _load_network_recommendations(db, provider_id)

    agent_output: dict[str, Any] | None = None
    agent_fn = get_agent("network_mix_analysis_agent")
    if agent_fn:
        try:
            ctx = AgentContext(db=db, trace_id=str(uuid4()))
            result = await agent_fn(
                ctx,
                {"provider_id": str(provider_id), "window_end": end.isoformat()},
            )
            agent_output = {
                "agent": result.agent_name,
                "confidence": result.confidence,
                "output": result.output,
                "evidence_ids": [str(e) for e in result.evidence_ids],
            }
            await db.commit()
        except Exception:
            logger.exception("network_mix_analysis_agent failed")
            await db.rollback()

    evidence = _format_evidence(dashboard, recs)
    router = get_llm_router()
    base = _template_interventions(dashboard, recs)

    if not router.list_providers():
        return {
            **base,
            "agent": agent_output,
            "evidence_preview": evidence[:1200],
        }

    try:
        user_content = (
            f"{evidence}\n\n"
            "Produce:\n"
            "1) Executive summary (2-3 sentences)\n"
            "2) Three to five numbered intervention levers with priority labels\n"
            "Base every statement on the bundle above."
        )
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ]
        synthesized = await router.chat(messages, provider=llm_provider)
        if synthesized and synthesized.get("text"):
            return {
                "executive_summary": synthesized["text"],
                "intervention_levers": base["intervention_levers"],
                "llm": True,
                "provider": synthesized.get("provider"),
                "model": synthesized.get("model"),
                "agent": agent_output,
                "evidence_preview": evidence[:1200],
            }
    except Exception:
        logger.exception("Network intervention LLM synthesis failed")

    return {
        **base,
        "agent": agent_output,
        "evidence_preview": evidence[:1200],
    }
