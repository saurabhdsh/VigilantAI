from typing import Annotated, Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import get_db, require_roles
from vigilant_platform.db.models import User as UserModel
from vigilant_platform.services.ingestion_service import ingest_claims_batch

router = APIRouter(prefix="/ingestion", tags=["ingestion"])


class IngestClaimsBody(BaseModel):
    source: str = Field(..., examples=["claims_edi"])
    idempotency_key: str
    claims: list[dict[str, Any]]


@router.post("/claims")
async def ingest_claims(
    body: IngestClaimsBody,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: Annotated[UserModel, Depends(require_roles("admin", "analyst"))],
):
    batch = await ingest_claims_batch(
        db,
        source=body.source,
        idempotency_key=body.idempotency_key,
        claims=body.claims,
    )
    return {"batch_id": str(batch.id), "status": batch.status, "record_count": batch.record_count}
