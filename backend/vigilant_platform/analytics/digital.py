"""Digital deflection analytics — funnel, friction, adoption scoring."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import APITransaction, PortalSession, ProviderInteraction, SupportCase


@dataclass
class DigitalProfile:
    provider_id: UUID
    manual_contacts: int
    digital_contacts: int
    portal_sessions: int
    api_calls: int
    support_cases: int
    friction_score: float  # higher = more manual load


async def interaction_counts(
    db: AsyncSession,
    provider_id: UUID,
    start: datetime,
    end: datetime,
) -> DigitalProfile:
    manual = await db.scalar(
        select(func.count(ProviderInteraction.id)).where(
            ProviderInteraction.provider_id == provider_id,
            ProviderInteraction.channel.in_(("phone", "chat")),
            ProviderInteraction.created_at >= start,
            ProviderInteraction.created_at <= end,
        )
    )
    digital = await db.scalar(
        select(func.count(ProviderInteraction.id)).where(
            ProviderInteraction.provider_id == provider_id,
            ProviderInteraction.channel.in_(("portal", "api")),
            ProviderInteraction.created_at >= start,
            ProviderInteraction.created_at <= end,
        )
    )
    ps = await db.scalar(
        select(func.count(PortalSession.id)).where(
            PortalSession.provider_id == provider_id,
            PortalSession.started_at >= start,
            PortalSession.started_at <= end,
        )
    )
    api_c = await db.scalar(
        select(func.count(APITransaction.id)).where(
            APITransaction.provider_id == provider_id,
            APITransaction.occurred_at >= start,
            APITransaction.occurred_at <= end,
        )
    )
    sc = await db.scalar(
        select(func.count(SupportCase.id)).where(
            SupportCase.provider_id == provider_id,
            SupportCase.opened_at >= start,
            SupportCase.opened_at <= end,
        )
    )
    m, d = int(manual or 0), int(digital or 0)
    total = m + d + 1e-6
    friction = m / total
    return DigitalProfile(
        provider_id=provider_id,
        manual_contacts=m,
        digital_contacts=d,
        portal_sessions=int(ps or 0),
        api_calls=int(api_c or 0),
        support_cases=int(sc or 0),
        friction_score=float(friction),
    )


def digital_propensity(profile: DigitalProfile) -> float:
    """0–1 higher = more digital adoption."""
    denom = (
        profile.manual_contacts
        + profile.digital_contacts
        + profile.portal_sessions
        + profile.api_calls
        + 1e-6
    )
    return (profile.digital_contacts + profile.portal_sessions + profile.api_calls) / denom
