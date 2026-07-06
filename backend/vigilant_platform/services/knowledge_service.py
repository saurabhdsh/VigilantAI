"""Structured + text retrieval for policies and benchmarks."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import Benchmark, PolicyDocument


async def get_active_policies(db: AsyncSession, limit: int = 50) -> list[PolicyDocument]:
    res = await db.execute(select(PolicyDocument).limit(limit))
    return list(res.scalars().all())


async def get_benchmark(db: AsyncSession, metric_key: str, segment: str):
    res = await db.execute(
        select(Benchmark).where(
            Benchmark.metric_key == metric_key,
            Benchmark.segment == segment,
        )
    )
    return res.scalar_one_or_none()


async def search_policy_keywords(db: AsyncSession, keywords: list[str]) -> list[PolicyDocument]:
    """Lightweight LIKE search — swap for vector retrieval when embeddings wired."""
    policies = await get_active_policies(db, limit=200)
    kw = [k.lower() for k in keywords]
    out: list[PolicyDocument] = []
    for p in policies:
        blob = (p.title + " " + (p.body_text or "")).lower()
        if any(k in blob for k in kw):
            out.append(p)
    return out[:20]
