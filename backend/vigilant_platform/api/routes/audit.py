from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import get_db, require_roles
from vigilant_platform.db.models import AuditRecord, User as UserModel

router = APIRouter(prefix="/audit", tags=["audit"])


async def _list_audit_rows(db: AsyncSession, *, limit: int) -> dict:
    res = await db.execute(select(AuditRecord).order_by(AuditRecord.created_at.desc()).limit(limit))
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": str(a.id),
                "action": a.action,
                "resource_type": a.resource_type,
                "resource_id": a.resource_id,
                "created_at": a.created_at.isoformat(),
                "payload": a.payload,
            }
            for a in rows
        ]
    }


@router.get("")
@router.get("/")
@router.get("/records")
async def list_audit(
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: Annotated[UserModel, Depends(require_roles("admin", "analyst", "reviewer"))],
    limit: int = Query(100, le=500),
):
    return await _list_audit_rows(db, limit=limit)
