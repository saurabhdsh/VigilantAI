"""Stateful workflow runner — LangGraph-inspired DAG over agent registry."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.agents.base import AgentContext, AgentResult
from vigilant_platform.agents.registry import get_agent
from vigilant_platform.db.models import AgentRun


class WorkflowRunner:
    def __init__(self, db: AsyncSession, trace_id: str | None = None):
        self.db = db
        self.trace_id = trace_id or str(uuid4())

    async def run_graph(
        self,
        workflow_name: str,
        steps: list[dict[str, Any]],
        initial_state: dict[str, Any],
    ) -> AgentRun:
        state = dict(initial_state)
        trace_log: list[dict[str, Any]] = []
        run = AgentRun(
            id=uuid4(),
            workflow_name=workflow_name,
            status="running",
            state=state,
            trace_log=[],
            started_at=datetime.now(timezone.utc),
        )
        self.db.add(run)
        await self.db.flush()

        ctx = AgentContext(db=self.db, trace_id=self.trace_id, correlation_id=state.get("correlation_id"))

        for step in steps:
            agent_id = step["agent"]
            params = dict(step.get("params", {}))
            for pk, sk in step.get("param_map", {}).items():
                params[pk] = state.get(sk)
            merged = {**params, **{k: state[k] for k in step.get("inject_state", []) if k in state}}
            fn = get_agent(agent_id)
            if not fn:
                raise KeyError(f"Unknown agent: {agent_id}")
            result: AgentResult = await fn(ctx, merged)
            state[step.get("output_key", agent_id)] = result.output
            if step.get("merge_evidence"):
                acc = list(state.get("evidence_ids", []))
                acc.extend(result.evidence_ids)
                state["evidence_ids"] = acc
            else:
                state.setdefault("evidence_ids", []).extend(result.evidence_ids)
            trace_log.append(result.to_log())

        run.state = state
        run.trace_log = trace_log
        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)
        await self.db.commit()
        await self.db.refresh(run)
        return run


# Pre-built DAG: coding anomaly investigation
CODING_ANOMALY_GRAPH: list[dict[str, Any]] = [
    {
        "agent": "coding_intensity_analysis_agent",
        "params": {},
        "param_map": {"provider_id": "provider_id", "window_end": "window_end"},
        "output_key": "coding",
        "merge_evidence": True,
    },
    {
        "agent": "root_cause_analysis_agent",
        "param_map": {"coding": "coding"},
        "output_key": "rca",
        "merge_evidence": True,
    },
    {
        "agent": "cost_impact_estimation_agent",
        "param_map": {"coding": "coding"},
        "params": {"volume_multiplier": 1.2},
        "output_key": "impact",
        "merge_evidence": True,
    },
    {"agent": "compliance_guardrail_agent", "params": {"sensitive_escalation": False}, "merge_evidence": True},
    {
        "agent": "explanation_traceability_agent",
        "param_map": {"evidence_ids": "evidence_ids"},
        "params": {
            "contributing_agents": [
                "coding_intensity_analysis_agent",
                "root_cause_analysis_agent",
                "cost_impact_estimation_agent",
                "compliance_guardrail_agent",
            ]
        },
        "output_key": "explain",
        "merge_evidence": True,
    },
]


def inject_rca_signals(state: dict[str, Any]) -> dict[str, Any]:
    coding = state.get("coding", {})
    params = {
        "signals": {
            "peer_z_score": float(coding.get("peer_z_score", 0)),
            "in_network_pct": float(state.get("in_network_pct", 1.0)),
            "friction_score": float(state.get("friction_score", 0)),
        }
    }
    return params
