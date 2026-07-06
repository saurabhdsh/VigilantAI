from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.digital import digital_propensity, interaction_counts
from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import DigitalFeature, Intervention, Recommendation

router = APIRouter(prefix="/analytics/digital", tags=["step3-digital"])


@router.get("/profile/{provider_id}")
async def digital_profile(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    days: int = Query(90, ge=7, le=365),
):
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    prof = await interaction_counts(db, provider_id, start, end)
    prop = digital_propensity(prof)
    return {
        "provider_id": str(provider_id),
        "manual_contacts": prof.manual_contacts,
        "digital_contacts": prof.digital_contacts,
        "portal_sessions": prof.portal_sessions,
        "api_calls": prof.api_calls,
        "support_cases": prof.support_cases,
        "friction_score": prof.friction_score,
        "digital_propensity": prop,
    }


@router.get("/features")
async def list_features(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    rows = (await db.execute(select(DigitalFeature))).scalars().all()
    return {"items": [{"key": f.key, "name": f.name, "channel": f.channel} for f in rows]}


@router.get("/interventions")
async def digital_interventions(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    res = await db.execute(select(Intervention).limit(50))
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": str(i.id),
                "title": i.title,
                "status": i.status,
                "baseline": i.baseline,
            }
            for i in rows
        ]
    }


@router.get("/recommendations")
async def digital_recs(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    res = await db.execute(select(Recommendation).where(Recommendation.rec_type.like("digital%")).limit(50))
    rows = res.scalars().all()
    return {"items": [{"id": str(r.id), "title": r.title, "rec_type": r.rec_type} for r in rows]}
