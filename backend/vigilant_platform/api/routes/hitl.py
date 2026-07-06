from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import get_db, require_roles
from vigilant_platform.db.models import HITLReview, Investigation, Recommendation, User as UserModel
from vigilant_platform.services.audit_service import write_audit

router = APIRouter(prefix="/hitl", tags=["hitl"])


class DecisionIn(BaseModel):
    decision: str  # approve | reject
    override_reason: str | None = None
    annotation: str | None = None


@router.post("/recommendations/{rec_id}/review")
async def review_recommendation(
    rec_id: UUID,
    body: DecisionIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[UserModel, Depends(require_roles("admin", "reviewer"))],
):
    rec = await db.get(Recommendation, rec_id)
    if not rec:
        raise HTTPException(404, "not found")
    if body.decision not in ("approve", "reject"):
        raise HTTPException(400, "invalid decision")
    rec.status = "approved" if body.decision == "approve" else "rejected"
    rev = HITLReview(
        id=uuid4(),
        recommendation_id=rec_id,
        reviewer_id=user.id,
        decision=body.decision,
        override_reason=body.override_reason,
        annotation=body.annotation,
        decided_at=datetime.now(timezone.utc),
    )
    db.add(rev)
    await db.commit()
    await write_audit(
        db,
        actor_id=user.id,
        action="hitl.decision",
        resource_type="recommendation",
        resource_id=str(rec_id),
        payload={"decision": body.decision},
    )
    return {"status": rec.status, "review_id": str(rev.id)}


class InvestigationIn(BaseModel):
    assignee: str | None = None


@router.post("/recommendations/{rec_id}/investigation")
async def open_investigation(
    rec_id: UUID,
    body: InvestigationIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[UserModel, Depends(require_roles("admin", "analyst", "reviewer"))],
):
    rec = await db.get(Recommendation, rec_id)
    if not rec:
        raise HTTPException(404, "not found")
    inv = Investigation(
        id=uuid4(),
        recommendation_id=rec_id,
        provider_id=rec.provider_id,
        status="open",
        opened_at=datetime.now(timezone.utc),
        assignee=body.assignee,
    )
    db.add(inv)
    await db.commit()
    return {"investigation_id": str(inv.id)}
