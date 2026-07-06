"""Step 4: Transformation & innovation — clustering on feature snapshots."""

from typing import Annotated

import numpy as np
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.transformation import cluster_providers, outlier_scores
from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import FeatureSnapshot, Recommendation

router = APIRouter(prefix="/analytics/transformation", tags=["step4-transformation"])


@router.get("/clusters")
async def clusters(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    k: int = Query(4, ge=2, le=12),
):
    res = await db.execute(select(FeatureSnapshot).limit(500))
    snaps = res.scalars().all()
    if len(snaps) < 3:
        return {"labels": [], "message": "insufficient feature snapshots"}
    mat = []
    for s in snaps:
        f = s.features
        vec = [
            float(f.get("cost_pmpm", 0)),
            float(f.get("coding_intensity", 0)),
            float(f.get("digital_propensity", 0)),
            float(f.get("quality_score", 0)),
        ]
        mat.append(vec)
    X = np.array(mat, dtype=float)
    cr = cluster_providers(X, k=k)
    outliers = outlier_scores(X)
    return {
        "n": len(snaps),
        "labels": cr.labels,
        "outlier_scores": [float(x) for x in outliers],
        "entity_ids": [str(s.entity_id) for s in snaps],
    }


@router.get("/playbooks")
async def playbooks(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    res = await db.execute(select(Recommendation).where(Recommendation.rec_type.like("transform%")).limit(50))
    rows = res.scalars().all()
    return {"items": [{"id": str(r.id), "title": r.title, "narrative": r.narrative} for r in rows]}
