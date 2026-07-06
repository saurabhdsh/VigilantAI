"""Deterministic coding intensity & peer variance — NOT LLM."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID

import numpy as np
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Claim, ClaimLine, Provider


@dataclass
class CodingWindowStats:
    provider_id: UUID
    window_start: date
    window_end: date
    total_allowed: Decimal
    total_units: Decimal
    line_count: int
    intensity_proxy: float  # allowed per unit


async def compute_provider_coding_stats(
    db: AsyncSession,
    provider_id: UUID,
    start: date,
    end: date,
) -> CodingWindowStats:
    q = (
        select(
            func.coalesce(func.sum(ClaimLine.allowed), 0),
            func.coalesce(func.sum(ClaimLine.units), 0),
            func.count(ClaimLine.id),
        )
        .join(Claim, Claim.id == ClaimLine.claim_id)
        .where(
            Claim.provider_id == provider_id,
            Claim.service_from >= start,
            Claim.service_from <= end,
        )
    )
    row = (await db.execute(q)).one()
    allowed, units, lines = row[0], row[1], row[2]
    units_f = float(units) if units else 1.0
    intensity = float(allowed) / units_f
    return CodingWindowStats(
        provider_id=provider_id,
        window_start=start,
        window_end=end,
        total_allowed=Decimal(str(allowed)),
        total_units=Decimal(str(units)),
        line_count=int(lines),
        intensity_proxy=intensity,
    )


async def peer_intensity_distribution(
    db: AsyncSession,
    specialty_id: UUID | None,
    start: date,
    end: date,
) -> tuple[np.ndarray, list[UUID]]:
    """Returns intensities for same specialty (peer group proxy)."""
    sub = (
        select(
            Claim.provider_id.label("pid"),
            (func.sum(ClaimLine.allowed) / func.nullif(func.sum(ClaimLine.units), 0)).label("intensity"),
        )
        .join(ClaimLine, ClaimLine.claim_id == Claim.id)
        .where(Claim.service_from >= start, Claim.service_from <= end)
        .group_by(Claim.provider_id)
    ).subquery()
    q = select(sub.c.pid, sub.c.intensity).join(Provider, Provider.id == sub.c.pid)
    if specialty_id:
        q = q.where(Provider.specialty_id == specialty_id)
    rows = (await db.execute(q)).all()
    ids = [r[0] for r in rows]
    vals = np.array([float(r[1] or 0) for r in rows], dtype=float)
    return vals, ids


def z_score(value: float, peers: np.ndarray) -> float:
    if peers.size < 2:
        return 0.0
    mu = float(np.mean(peers))
    sigma = float(np.std(peers, ddof=1)) or 1e-9
    return (value - mu) / sigma


def change_point_simple(series: list[float]) -> int | None:
    """Simple mean-shift index (placeholder for Bayesian/Ruptures in production)."""
    if len(series) < 4:
        return None
    arr = np.array(series, dtype=float)
    best_i, best_score = None, -1.0
    for i in range(2, len(arr) - 2):
        a, b = arr[:i], arr[i:]
        score = abs(float(np.mean(a) - np.mean(b))) / (float(np.std(arr)) + 1e-9)
        if score > best_score:
            best_score, best_i = score, i
    return best_i if best_score > 1.5 else None


def build_coding_shift_features(stats_current: CodingWindowStats, stats_prior: CodingWindowStats) -> dict[str, Any]:
    def pct_change(a: Decimal, b: Decimal) -> float:
        bf = float(b) if float(b) != 0 else 1.0
        return (float(a) - float(b)) / bf * 100.0

    return {
        "intensity_proxy_delta_pct": pct_change(
            stats_current.total_allowed / (stats_current.total_units or 1),
            stats_prior.total_allowed / (stats_prior.total_units or 1),
        ),
        "volume_lines_delta": stats_current.line_count - stats_prior.line_count,
        "allowed_delta_pct": pct_change(stats_current.total_allowed, stats_prior.total_allowed),
    }
