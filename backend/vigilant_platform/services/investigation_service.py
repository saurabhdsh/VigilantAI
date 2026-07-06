"""Coding investigation cases — CRUD helpers."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import CodingIntensityInvestigationCase, CodingInvestigationCase


async def open_case(
    db: AsyncSession,
    *,
    claim_id: UUID,
    provider_id: UUID,
    title: str,
    anomaly_analysis_id: UUID | None,
    opened_by_user_id: UUID | None,
) -> CodingInvestigationCase:
    now = datetime.now(timezone.utc)
    row = CodingInvestigationCase(
        id=uuid4(),
        claim_id=claim_id,
        provider_id=provider_id,
        anomaly_analysis_id=anomaly_analysis_id,
        title=title,
        status="open",
        reviewer_notes=None,
        outcome=None,
        linked_actions=[],
        opened_by_user_id=opened_by_user_id,
        opened_at=now,
        closed_at=None,
        updated_at=now,
    )
    db.add(row)
    await db.flush()
    return row


async def update_case(
    db: AsyncSession,
    case_id: UUID,
    *,
    status: str | None = None,
    reviewer_notes: str | None = None,
    outcome: str | None = None,
    linked_actions: list[dict] | None = None,
) -> CodingInvestigationCase | None:
    row = await db.get(CodingInvestigationCase, case_id)
    if not row:
        return None
    if status is not None:
        row.status = status
        if status == "closed":
            row.closed_at = datetime.now(timezone.utc)
    if reviewer_notes is not None:
        row.reviewer_notes = reviewer_notes
    if outcome is not None:
        row.outcome = outcome
    if linked_actions is not None:
        row.linked_actions = linked_actions
    row.updated_at = datetime.now(timezone.utc)
    await db.flush()
    return row


async def list_cases_for_provider(
    db: AsyncSession,
    provider_id: UUID,
    *,
    limit: int = 50,
) -> list[CodingInvestigationCase]:
    q = (
        select(CodingInvestigationCase)
        .where(CodingInvestigationCase.provider_id == provider_id)
        .order_by(CodingInvestigationCase.opened_at.desc())
        .limit(limit)
    )
    return list((await db.execute(q)).scalars().all())


class InvestigationCaseService:
    async def createCaseFromShift(
        self,
        db: AsyncSession,
        *,
        provider_id: UUID,
        severity: str,
        exposure: float,
        summary: str,
        assignee: str | None = None,
    ) -> CodingIntensityInvestigationCase:
        now = datetime.now(timezone.utc)
        row = CodingIntensityInvestigationCase(
            id=uuid4(),
            provider_id=provider_id,
            severity=severity,
            exposure=exposure,
            summary=summary,
            status="open",
            assignee=assignee,
            comments=[],
            hitl_history=[],
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        await db.flush()
        return row

    async def assignCase(
        self,
        db: AsyncSession,
        *,
        case_id: UUID,
        assignee: str,
    ) -> CodingIntensityInvestigationCase | None:
        row = await db.get(CodingIntensityInvestigationCase, case_id)
        if not row:
            return None
        row.assignee = assignee
        row.updated_at = datetime.now(timezone.utc)
        await db.flush()
        return row

    async def storeComments(
        self,
        db: AsyncSession,
        *,
        case_id: UUID,
        author: str,
        comment: str,
    ) -> CodingIntensityInvestigationCase | None:
        row = await db.get(CodingIntensityInvestigationCase, case_id)
        if not row:
            return None
        history = list(row.comments or [])
        history.append({"author": author, "comment": comment, "at": datetime.now(timezone.utc).isoformat()})
        row.comments = history
        row.updated_at = datetime.now(timezone.utc)
        await db.flush()
        return row

    async def storeHITLHistory(
        self,
        db: AsyncSession,
        *,
        case_id: UUID,
        action: str,
        actor: str,
        notes: str | None = None,
    ) -> CodingIntensityInvestigationCase | None:
        row = await db.get(CodingIntensityInvestigationCase, case_id)
        if not row:
            return None
        history = list(row.hitl_history or [])
        history.append(
            {"action": action, "actor": actor, "notes": notes, "at": datetime.now(timezone.utc).isoformat()}
        )
        row.hitl_history = history
        row.updated_at = datetime.now(timezone.utc)
        await db.flush()
        return row
