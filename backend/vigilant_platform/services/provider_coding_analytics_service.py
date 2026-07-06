"""Provider-level coding analytics helpers for intensity shift workbench."""

from __future__ import annotations

from collections import defaultdict
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.db.models import ProviderCodingSnapshot


class ProviderCodingAnalyticsService:
    async def loadProviderClaims(self, db: AsyncSession, provider_id: UUID) -> list[ProviderCodingSnapshot]:
        rows = await db.execute(
            select(ProviderCodingSnapshot)
            .where(ProviderCodingSnapshot.provider_id == provider_id)
            .order_by(ProviderCodingSnapshot.snapshot_year, ProviderCodingSnapshot.cpt_code)
        )
        return list(rows.scalars().all())

    async def aggregateByCptRange(
        self,
        db: AsyncSession,
        provider_id: UUID,
        *,
        baseline_year: int,
        comparison_year: int,
        cpt_codes: list[str],
    ) -> dict[str, list[dict[str, Any]]]:
        rows = await db.execute(
            select(ProviderCodingSnapshot).where(
                and_(
                    ProviderCodingSnapshot.provider_id == provider_id,
                    ProviderCodingSnapshot.snapshot_year.in_([baseline_year, comparison_year]),
                    ProviderCodingSnapshot.cpt_code.in_(cpt_codes),
                )
            )
        )
        snapshots = list(rows.scalars().all())
        by_year: dict[int, dict[str, dict[str, Any]]] = defaultdict(dict)
        for row in snapshots:
            by_year[row.snapshot_year][row.cpt_code] = {
                "cpt_code": row.cpt_code,
                "frequency": row.frequency,
                "paid_amount": float(row.paid_amount or Decimal("0")),
                "denied_amount": float(row.denied_amount or Decimal("0")),
                "weight": float(row.weight),
                "claim_icn": row.claim_icn,
            }

        def materialize(year: int) -> list[dict[str, Any]]:
            out: list[dict[str, Any]] = []
            for code in cpt_codes:
                out.append(
                    by_year.get(year, {}).get(
                        code,
                        {
                            "cpt_code": code,
                            "frequency": 0,
                            "paid_amount": 0.0,
                            "denied_amount": 0.0,
                            "weight": 0.0,
                            "claim_icn": None,
                        },
                    )
                )
            return out

        return {
            "baseline": materialize(baseline_year),
            "comparison": materialize(comparison_year),
        }

    def identifyCodeCreep(
        self,
        baseline_rows: list[dict[str, Any]],
        comparison_rows: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        base_freq = {row["cpt_code"]: float(row.get("frequency", 0)) for row in baseline_rows}
        comp_freq = {row["cpt_code"]: float(row.get("frequency", 0)) for row in comparison_rows}
        out = []
        for code in sorted(set(base_freq) | set(comp_freq)):
            delta = comp_freq.get(code, 0.0) - base_freq.get(code, 0.0)
            out.append({"cpt_code": code, "delta_frequency": delta, "direction": "up" if delta > 0 else "down"})
        out.sort(key=lambda x: abs(x["delta_frequency"]), reverse=True)
        return out
