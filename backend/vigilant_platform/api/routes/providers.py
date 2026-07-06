"""Provider directory for UI pickers — id, display name, NPI."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import Provider

router = APIRouter(prefix="/providers", tags=["providers"])


class ProviderItem(BaseModel):
    id: str
    name: str
    npi: str
    region_code: str | None = None


class ProviderListOut(BaseModel):
    items: list[ProviderItem]


@router.get("", response_model=ProviderListOut)
async def list_providers(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
    limit: int = Query(500, ge=1, le=2000),
    q: str | None = Query(None, description="Filter by name or NPI (contains, case-insensitive)"),
):
    stmt = select(Provider).order_by(Provider.name).limit(limit)
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = select(Provider).where(
            (Provider.name.ilike(term)) | (Provider.npi.ilike(term))
        ).order_by(Provider.name).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    return ProviderListOut(
        items=[
            ProviderItem(
                id=str(p.id),
                name=p.name,
                npi=p.npi,
                region_code=p.region_code,
            )
            for p in rows
        ]
    )
