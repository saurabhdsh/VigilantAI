from datetime import date, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.network import build_network_dashboard
from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import Recommendation
from vigilant_platform.services.network_intervention_service import (
    _load_network_recommendations,
    generate_network_interventions,
)

router = APIRouter(prefix="/analytics/network", tags=["step2-network"])


class NetworkInterventionRequest(BaseModel):
    llm_provider: str | None = None
    window_days: int = 90


@router.get("/summary/{provider_id}")
async def network_summary(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    window_days: int = Query(90, ge=7, le=730),
):
    """Provider network dashboard — extends legacy summary fields with comparison & ops drill-down."""
    end = date.today()
    start = end - timedelta(days=window_days)
    data = await build_network_dashboard(db, provider_id, start, end)
    recs = await _load_network_recommendations(db, provider_id)
    data["recommendations"] = recs
    return data


@router.post("/interventions/{provider_id}")
async def network_interventions(
    provider_id: UUID,
    body: NetworkInterventionRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    return await generate_network_interventions(
        db,
        provider_id,
        window_days=body.window_days,
        llm_provider=body.llm_provider,
    )


@router.get("/recommendations")
async def network_recs(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    provider_id: UUID | None = None,
    limit: int = 50,
):
    if provider_id:
        items = await _load_network_recommendations(db, provider_id, limit=limit)
    else:
        res = await db.execute(
            select(Recommendation)
            .where(Recommendation.rec_type.like("network%"))
            .order_by(desc(Recommendation.priority_score))
            .limit(limit)
        )
        rows = res.scalars().all()
        items = [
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
    return {"items": items}
