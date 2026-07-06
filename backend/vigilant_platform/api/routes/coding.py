"""Step 1: Coding intensity — APIs for UI visibility."""

from datetime import date, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_intensity import (
    compute_provider_coding_stats,
    peer_intensity_distribution,
    z_score,
)
from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import EvidenceArtifact, Provider, Recommendation

router = APIRouter(prefix="/analytics/coding", tags=["step1-coding"])


@router.get("/intensity/{provider_id}")
async def coding_intensity(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    window_days: int = Query(90, ge=7, le=730),
):
    end = date.today()
    start = end - timedelta(days=window_days)
    prior_end = start - timedelta(days=1)
    prior_start = prior_end - timedelta(days=window_days)
    cur = await compute_provider_coding_stats(db, provider_id, start, end)
    prev = await compute_provider_coding_stats(db, provider_id, prior_start, prior_end)
    prov = await db.get(Provider, provider_id)
    peers, _ = await peer_intensity_distribution(db, prov.specialty_id if prov else None, start, end)
    z = z_score(cur.intensity_proxy, peers)
    return {
        "provider_id": str(provider_id),
        "window": {"start": str(start), "end": str(end)},
        "intensity_proxy": cur.intensity_proxy,
        "prior_intensity_proxy": prev.intensity_proxy,
        "peer_z_score": z,
        "peer_sample_size": int(peers.size),
        "reimbursement_trend": {
            "current_allowed": str(cur.total_allowed),
            "prior_allowed": str(prev.total_allowed),
        },
    }


@router.get("/recommendations/{provider_id}")
async def coding_recs(
    provider_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    res = await db.execute(
        select(Recommendation).where(
            Recommendation.provider_id == provider_id,
            or_(
                Recommendation.rec_type.like("coding%"),
                Recommendation.rec_type == "coding_peer_review",
            ),
        )
    )
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": str(r.id),
                "title": r.title,
                "rec_type": r.rec_type,
                "confidence": float(r.confidence),
                "status": r.status,
            }
            for r in rows
        ]
    }


@router.get("/evidence/{evidence_id}")
async def get_evidence(
    evidence_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    ev = await db.get(EvidenceArtifact, evidence_id)
    if not ev:
        return {"error": "not_found"}
    return {"id": str(ev.id), "kind": ev.kind, "payload": ev.payload, "reference": ev.reference}
