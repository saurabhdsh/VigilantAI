"""Batch ingestion with lineage and idempotent batch keys."""

from __future__ import annotations

import logging
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Claim, ClaimLine, DataLineageEdge, IngestionBatch, ProcedureCode
from vigilant_platform.db.session import async_session_factory
from vigilant_platform.events.bus import build_envelope, publish
from vigilant_platform.events.contracts import ClaimsIngestedPayload

logger = logging.getLogger("vigilant.ingestion")


def _parse_date(v: str | date) -> date:
    if isinstance(v, date):
        return v
    return date.fromisoformat(str(v)[:10])


async def _run_coding_pipeline_for_claims(claim_ids: list[UUID]) -> None:
    from vigilant_platform.workflows.coding_intelligence_pipeline import run_coding_intelligence_for_claim

    for cid in claim_ids:
        try:
            async with async_session_factory() as session:
                await run_coding_intelligence_for_claim(
                    session,
                    cid,
                    trigger_event_type="claims.ingested",
                    correlation_id=None,
                    emit_actions=False,
                )
                await session.commit()
        except Exception:
            logger.exception("coding intelligence pipeline failed for claim %s", cid)


async def ingest_claims_batch(
    db: AsyncSession,
    *,
    source: str,
    idempotency_key: str,
    claims: list[dict[str, Any]],
) -> IngestionBatch:
    _ = idempotency_key  # reserved for unique constraint / dedupe store in production
    batch = IngestionBatch(
        id=uuid4(),
        source=source,
        status="processing",
        record_count=len(claims),
        started_at=datetime.now(timezone.utc),
        lineage={"idempotency_key": idempotency_key},
    )
    db.add(batch)
    await db.flush()

    claim_ids: list[UUID] = []
    for c in claims:
        cid = uuid4()
        claim_ids.append(cid)
        claim = Claim(
            id=cid,
            claim_number=c["claim_number"],
            provider_id=UUID(c["provider_id"]),
            facility_id=UUID(c["facility_id"]) if c.get("facility_id") else None,
            service_from=_parse_date(c["service_from"]),
            service_to=_parse_date(c["service_to"]) if c.get("service_to") else None,
            claim_type=c.get("claim_type", "PROF"),
            in_network=c.get("in_network", True),
            admission_type=c.get("admission_type"),
            visit_type=c.get("visit_type"),
            total_allowed=Decimal(str(c.get("total_allowed", 0))),
            total_paid=Decimal(str(c.get("total_paid", 0))),
            raw_metadata=c.get("metadata"),
        )
        db.add(claim)
        for line in c.get("lines", []):
            proc = await db.execute(select(ProcedureCode).where(ProcedureCode.code == line["procedure_code"]))
            pc = proc.scalar_one_or_none()
            if not pc:
                pc = ProcedureCode(
                    id=uuid4(),
                    code=line["procedure_code"],
                    code_type=line.get("code_type", "CPT"),
                    description=line.get("description"),
                )
                db.add(pc)
                await db.flush()
            cl = ClaimLine(
                id=uuid4(),
                claim_id=cid,
                line_number=int(line.get("line_number", 1)),
                procedure_id=pc.id,
                diagnosis_ids=line.get("diagnosis_ids"),
                units=Decimal(str(line.get("units", 1))),
                modifiers=line.get("modifiers"),
                place_of_service=line.get("place_of_service"),
                allowed=Decimal(str(line.get("allowed", 0))),
                paid=Decimal(str(line.get("paid", 0))),
            )
            db.add(cl)
        edge = DataLineageEdge(
            id=uuid4(),
            from_ref=f"source:{source}",
            to_ref=f"claim:{cid}",
            transform="canonical_claim",
            batch_id=batch.id,
        )
        db.add(edge)

    batch.status = "completed"
    batch.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(batch)

    env = build_envelope(
        "claims.ingested",
        "ingestion-service",
        ClaimsIngestedPayload(
            batch_id=batch.id,
            claim_ids=claim_ids,
            source=source,
            idempotency_key=idempotency_key,
        ).model_dump(mode="json"),
    )
    await publish("claims", env)
    await _run_coding_pipeline_for_claims(claim_ids)
    return batch
