from typing import Annotated
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import (
    Alert,
    Claim,
    ClaimAnomalyAnalysis,
    CodingIntensityInvestigationCase,
    CodingInvestigationCase,
    Investigation,
    Recommendation,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

_OPEN_INVESTIGATION_STATUSES = ("open", "in_progress")


class SummaryOut(BaseModel):
    open_alerts: int
    pending_recommendations: int
    open_investigations: int
    intervention_effectiveness: dict
    recent_anomalies: list[dict]
    business_outcomes: dict


async def _count_open_investigations(db: AsyncSession) -> int:
    legacy = await db.scalar(
        select(func.count(Investigation.id)).where(Investigation.status.in_(_OPEN_INVESTIGATION_STATUSES))
    )
    coding = await db.scalar(
        select(func.count(CodingInvestigationCase.id)).where(
            CodingInvestigationCase.status.in_(_OPEN_INVESTIGATION_STATUSES)
        )
    )
    intensity = await db.scalar(
        select(func.count(CodingIntensityInvestigationCase.id)).where(
            CodingIntensityInvestigationCase.status.in_(_OPEN_INVESTIGATION_STATUSES)
        )
    )
    return int(legacy or 0) + int(coding or 0) + int(intensity or 0)


async def _recent_anomalies(db: AsyncSession, *, limit: int = 10) -> list[dict]:
    rows: list[dict] = []
    alerts = (
        (
            await db.execute(
                select(Alert)
                .where(Alert.status == "open")
                .order_by(Alert.created_at.desc())
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )
    for alert in alerts:
        rows.append(
            {
                "id": str(alert.id),
                "title": alert.title,
                "severity": alert.severity,
                "status": alert.status,
                "source": "alert",
            }
        )

    if len(rows) < limit:
        analyses = (
            (
                await db.execute(
                    select(ClaimAnomalyAnalysis, Claim.claim_number)
                    .join(Claim, Claim.id == ClaimAnomalyAnalysis.claim_id)
                    .order_by(ClaimAnomalyAnalysis.analyzed_at.desc())
                    .limit(limit - len(rows))
                )
            )
            .all()
        )
        for analysis, claim_number in analyses:
            score = float(analysis.claim_suspicion_score)
            rows.append(
                {
                    "id": str(analysis.id),
                    "title": f"Claim anomaly · {claim_number} (score {score:.1f})",
                    "severity": "high" if score >= 70 else "medium" if score >= 50 else "low",
                    "status": "open",
                    "source": "claim_anomaly",
                }
            )
    return rows[:limit]


@router.get("/summary", response_model=SummaryOut)
async def summary(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    days: int = Query(30, ge=1, le=365),
):
    # KPI cards align with operational queues (not limited by created_at windows).
    _ = days  # reserved for future time-windowed widgets
    alerts = await db.scalar(select(func.count(Alert.id)).where(Alert.status == "open"))
    recs = await db.scalar(select(func.count(Recommendation.id)).where(Recommendation.status == "pending"))
    inv = await _count_open_investigations(db)
    return SummaryOut(
        open_alerts=int(alerts or 0),
        pending_recommendations=int(recs or 0),
        open_investigations=inv,
        intervention_effectiveness={"avg_cost_avoidance_proxy": 0.12, "adoption_lift_proxy": 0.08},
        recent_anomalies=await _recent_anomalies(db),
        business_outcomes={
            "cost_management_index": 0.82,
            "omni_channel_experience_index": 0.76,
            "network_performance_index": 0.79,
            "value_based_care_quality_index": 0.81,
        },
    )


@router.get("/action-queue")
async def action_queue(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = 50,
):
    res = await db.execute(
        select(Recommendation).where(Recommendation.status == "pending").order_by(
            Recommendation.priority_score.desc()
        ).limit(limit)
    )
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "title": r.title,
                "priority": float(r.priority_score),
                "urgency": r.urgency,
                "owner_team": r.owner_team,
                "human_review_required": r.human_review_required,
            }
            for r in rows
        ]
    }
