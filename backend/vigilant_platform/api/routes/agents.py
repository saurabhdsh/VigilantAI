from datetime import date
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

import vigilant_platform.agents.implementations  # noqa: F401 — register agents
from vigilant_platform.agents.orchestrator import CODING_ANOMALY_GRAPH, WorkflowRunner
from vigilant_platform.agents.registry import list_agents
from vigilant_platform.api.deps import CurrentUser, get_db, require_roles
from sqlalchemy import select

from vigilant_platform.db.models import AgentRun
from vigilant_platform.services.recommendation_service import create_recommendation, score_priority

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("/registry")
async def registry(_user: CurrentUser):
    return {"agents": list_agents()}


@router.get("/runs")
async def list_runs(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = 50,
):
    res = await db.execute(select(AgentRun).order_by(AgentRun.started_at.desc()).limit(limit))
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "workflow_name": r.workflow_name,
                "status": r.status,
                "started_at": r.started_at.isoformat(),
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
                "trace_log": r.trace_log,
            }
            for r in rows
        ]
    }


class RunCodingWorkflow(BaseModel):
    provider_id: UUID
    window_end: str | None = None


@router.post("/workflows/coding-anomaly")
async def run_coding_anomaly(
    body: RunCodingWorkflow,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_roles("admin", "analyst"))],
):
    end = date.fromisoformat(body.window_end) if body.window_end else date.today()
    runner = WorkflowRunner(db)
    initial_state: dict = {
        "provider_id": str(body.provider_id),
        "window_end": end.isoformat(),
        "evidence_ids": [],
        "correlation_id": None,
    }
    run = await runner.run_graph("coding_anomaly_investigation", CODING_ANOMALY_GRAPH, initial_state)
    coding = run.state.get("coding", {})
    impact = run.state.get("impact", {})
    raw_ev = run.state.get("evidence_ids", [])

    def _as_uuid(x) -> UUID:
        return x if isinstance(x, UUID) else UUID(str(x))

    ev_ids = [_as_uuid(x) for x in raw_ev]
    priority = score_priority(
        impact_usd=float(impact.get("estimated_impact_usd", 0)),
        confidence=float(coding.get("peer_z_score", 0)) / 5.0 + 0.3,
        urgency_weight=1.5 if abs(float(coding.get("peer_z_score", 0))) > 2 else 1.0,
    )
    conf = min(1.0, abs(float(coding.get("peer_z_score", 0))) / 5.0)
    rec = await create_recommendation(
        db,
        title="Review coding intensity shift vs peers",
        rec_type="coding_peer_review",
        priority_score=priority,
        confidence=Decimal(str(round(conf, 4))),
        urgency="high" if abs(float(coding.get("peer_z_score", 0))) > 2 else "medium",
        owner_team="program_integrity",
        narrative="Peer-normalized coding intensity variance detected; see agent trace.",
        provider_id=body.provider_id,
        estimated_impact_usd=None,
        impacted_metrics={"peer_z_score": coding.get("peer_z_score")},
        evidence_ids=ev_ids,
        agent_trace={"agent_run_id": str(run.id), "workflow": run.workflow_name, "trace": run.trace_log},
        human_review_required=True,
        policy_version_refs=["policy_coding_v1"],
    )
    return {"agent_run_id": str(run.id), "recommendation_id": str(rec.id), "state": run.state}
