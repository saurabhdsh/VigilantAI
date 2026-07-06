"""Month-over-month / quarter-over-quarter coding drift (deterministic)."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_intensity import change_point_simple
from vigilant_platform.db.models import Claim, ClaimLine, ProcedureCode, ProviderBehaviorProfile


async def monthly_code_mix_series(
    db: AsyncSession,
    provider_id: UUID,
    *,
    months: int = 6,
) -> dict[str, Any]:
    """Per-calendar-month intensity proxy and top procedure shares (portable SQL)."""
    end = date.today()
    start = end - timedelta(days=31 * months)

    q = (
        select(Claim.service_from, ClaimLine.allowed, ClaimLine.units, ProcedureCode.code)
        .join(ClaimLine, ClaimLine.claim_id == Claim.id)
        .join(ProcedureCode, ProcedureCode.id == ClaimLine.procedure_id)
        .where(Claim.provider_id == provider_id, Claim.service_from >= start)
    )
    rows = (await db.execute(q)).all()

    by_month: dict[str, dict[str, Any]] = {}
    for svc, allowed, units, code in rows:
        if not svc:
            continue
        ym = svc.strftime("%Y-%m") if hasattr(svc, "strftime") else str(svc)[:7]
        if ym not in by_month:
            by_month[ym] = {
                "allowed": Decimal("0"),
                "units": Decimal("0"),
                "lines": 0,
                "codes": defaultdict(int),
            }
        b = by_month[ym]
        b["allowed"] += Decimal(str(allowed or 0))
        b["units"] += Decimal(str(units or 0))
        b["lines"] += 1
        b["codes"][code] += 1

    series: list[dict[str, Any]] = []
    for ym in sorted(by_month.keys()):
        b = by_month[ym]
        u = float(b["units"]) if b["units"] else 1.0
        intensity = float(b["allowed"]) / u
        total_code_lines = sum(b["codes"].values()) or 1
        top_codes = sorted(b["codes"].items(), key=lambda x: -x[1])[:5]
        series.append(
            {
                "month": ym,
                "intensity_proxy": round(intensity, 4),
                "total_allowed": str(b["allowed"]),
                "top_procedure_shares": {c: round(n / total_code_lines, 4) for c, n in top_codes},
            }
        )

    intensities = [s["intensity_proxy"] for s in series]
    mom: list[dict[str, Any]] = []
    for i in range(1, len(series)):
        prev, cur = series[i - 1], series[i]
        dp = (
            (cur["intensity_proxy"] - prev["intensity_proxy"]) / prev["intensity_proxy"] * 100.0
            if prev["intensity_proxy"]
            else 0.0
        )
        mom.append({"from": prev["month"], "to": cur["month"], "intensity_proxy_delta_pct": round(dp, 2)})

    qoq: list[dict[str, Any]] = []
    for i in range(3, len(series)):
        prev, cur = series[i - 3], series[i]
        dp = (
            (cur["intensity_proxy"] - prev["intensity_proxy"]) / prev["intensity_proxy"] * 100.0
            if prev["intensity_proxy"]
            else 0.0
        )
        qoq.append({"from": prev["month"], "to": cur["month"], "intensity_proxy_delta_pct": round(dp, 2)})

    cp = change_point_simple(intensities)
    pattern = "stable"
    if len(intensities) >= 3:
        if intensities[-1] > intensities[0] * 1.08:
            pattern = "sustained_increase"
        elif intensities[-1] < intensities[0] * 0.92:
            pattern = "sustained_decrease"

    prof = (
        await db.execute(
            select(ProviderBehaviorProfile)
            .where(ProviderBehaviorProfile.provider_id == provider_id)
            .order_by(desc(ProviderBehaviorProfile.period_end))
            .limit(1)
        )
    ).scalar_one_or_none()
    operational_system_events: list[dict[str, Any]] = []
    if prof and prof.drift_flags and isinstance(prof.drift_flags, dict):
        raw = prof.drift_flags.get("operational_system_events")
        if isinstance(raw, list):
            operational_system_events = raw

    sudden_change_note = None
    if cp is not None and operational_system_events:
        sudden_change_note = (
            "Intensity series shows a structural shift; compare timing to operational_system_events "
            "(fee updates, system releases, contract changes)."
        )

    return {
        "provider_id": str(provider_id),
        "months": months,
        "monthly_series": series,
        "month_over_month": mom,
        "quarter_over_quarter": qoq,
        "change_point_index": cp,
        "pattern_summary": pattern,
        "code_family_migration": _code_family_migration(series),
        "operational_system_events": operational_system_events,
        "sudden_change_note": sudden_change_note,
    }


def _code_family_migration(series: list[dict[str, Any]]) -> dict[str, Any]:
    if len(series) < 2:
        return {"note": "insufficient_history"}
    first, last = series[0], series[-1]

    def band_share(shares: dict[str, float], high: bool) -> float:
        s = 0.0
        for code, p in shares.items():
            c = code.replace(".", "")
            if high and (c.startswith("99214") or c.startswith("99215")):
                s += p
            if not high and (c.startswith("99211") or c.startswith("99212") or c.startswith("99213")):
                s += p
        return s

    f_hi = band_share(first.get("top_procedure_shares") or {}, True)
    l_hi = band_share(last.get("top_procedure_shares") or {}, True)
    return {
        "higher_em_share_first": round(f_hi, 4),
        "higher_em_share_last": round(l_hi, 4),
        "migration_delta": round(l_hi - f_hi, 4),
    }
