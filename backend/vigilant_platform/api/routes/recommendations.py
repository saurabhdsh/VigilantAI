from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.api.deps import require_roles
from vigilant_platform.db.models import FeedbackRecord, Recommendation
from vigilant_platform.services.audit_service import write_audit

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("")
async def list_recommendations(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    status_filter: str | None = None,
    limit: int = 100,
):
    q = select(Recommendation).order_by(Recommendation.priority_score.desc()).limit(limit)
    if status_filter:
        q = select(Recommendation).where(Recommendation.status == status_filter).order_by(
            Recommendation.priority_score.desc()
        ).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "title": r.title,
                "rec_type": r.rec_type,
                "narrative": r.narrative,
                "priority_score": float(r.priority_score),
                "confidence": float(r.confidence),
                "urgency": r.urgency,
                "owner_team": r.owner_team,
                "estimated_impact_usd": str(r.estimated_impact_usd)
                if r.estimated_impact_usd
                else None,
                "impacted_metrics": r.impacted_metrics,
                "evidence_ids": [str(e) for e in (r.evidence_ids or [])],
                "agent_trace": r.agent_trace,
                "human_review_required": r.human_review_required,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.get("/{rec_id}")
async def get_recommendation(
    rec_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    r = await db.get(Recommendation, rec_id)
    if not r:
        raise HTTPException(404, "not found")
    return {
        "id": str(r.id),
        "title": r.title,
        "narrative": r.narrative,
        "why_generated": r.narrative,
        "evidence_ids": [str(e) for e in (r.evidence_ids or [])],
        "agent_trace": r.agent_trace,
        "confidence": float(r.confidence),
        "estimated_impact_usd": str(r.estimated_impact_usd) if r.estimated_impact_usd else None,
        "human_review_required": r.human_review_required,
        "status": r.status,
    }


class FeedbackIn(BaseModel):
    label: str
    comment: str | None = None


@router.post("/{rec_id}/feedback")
async def add_feedback(
    rec_id: UUID,
    body: FeedbackIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_roles("admin", "analyst", "reviewer"))],
):
    fb = FeedbackRecord(
        id=uuid4(),
        recommendation_id=rec_id,
        user_id=user.id,
        label=body.label,
        comment=body.comment,
        created_at=datetime.now(timezone.utc),
    )
    db.add(fb)
    await db.commit()
    await write_audit(
        db,
        actor_id=user.id,
        action="feedback.create",
        resource_type="recommendation",
        resource_id=str(rec_id),
        payload={"label": body.label},
    )
    return {"ok": True}
