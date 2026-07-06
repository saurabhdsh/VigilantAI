"""Network comparison, IP/OP, site-of-care mix — deterministic."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from statistics import median
from typing import Any
from uuid import UUID

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from vigilant_platform.db.models import (
    Benchmark,
    Claim,
    Contract,
    CostMetric,
    Encounter,
    Facility,
    Provider,
)


@dataclass
class NetworkMixSummary:
    provider_id: UUID
    in_network_pct: float
    ip_op_ratio: float | None
    site_of_care_mix: dict[str, float]


def _dialect_name(db: AsyncSession) -> str:
    bind = db.get_bind()
    return bind.dialect.name if bind is not None else "sqlite"


def _month_bucket(column, dialect_name: str):
    """YYYY-MM bucket — SQLite strftime vs PostgreSQL to_char."""
    if dialect_name.startswith("sqlite"):
        return func.strftime("%Y-%m", column)
    return func.to_char(column, "YYYY-MM")


async def compute_claim_network_mix(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> tuple[float, int]:
    q = select(
        func.sum(case((Claim.in_network.is_(True), 1), else_=0)),
        func.count(Claim.id),
    ).where(
        Claim.provider_id == provider_id,
        Claim.service_from >= start,
        Claim.service_from <= end,
    )
    row = (await db.execute(q)).one()
    inn, tot = int(row[0] or 0), int(row[1] or 0)
    pct = inn / tot if tot else 0.0
    return pct, tot


async def compute_ip_op_encounters(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> tuple[int, int]:
    q = (
        select(Encounter.site_of_care, func.count(Encounter.id))
        .where(
            Encounter.provider_id == provider_id,
            Encounter.encounter_date >= start,
            Encounter.encounter_date <= end,
        )
        .group_by(Encounter.site_of_care)
    )
    rows = (await db.execute(q)).all()
    ip = sum(int(c) for s, c in rows if s == "IP")
    op = sum(int(c) for s, c in rows if s in ("OP", "ASC", "HHA"))
    if ip + op == 0:
        mix, _ = await resolve_site_of_care_mix(db, provider_id, start, end)
        if mix:
            scale = 100
            ip = max(1, round(mix.get("IP", 0) * scale))
            op = max(
                1,
                round(sum(mix.get(k, 0) for k in ("OP", "ASC", "HHA")) * scale),
            )
    return ip, op


def _mix_from_encounter_rows(rows) -> dict[str, float]:
    total = sum(int(c) for _, c in rows)
    if not total:
        return {}
    return {str(s): float(c) / total for s, c in rows}


async def resolve_site_of_care_mix(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> tuple[dict[str, float], str]:
    q = (
        select(Encounter.site_of_care, func.count(Encounter.id))
        .where(
            Encounter.provider_id == provider_id,
            Encounter.encounter_date >= start,
            Encounter.encounter_date <= end,
        )
        .group_by(Encounter.site_of_care)
    )
    rows = (await db.execute(q)).all()
    mix = _mix_from_encounter_rows(rows)
    if mix:
        return mix, "encounters"
    cost = await latest_cost_metrics(db, provider_id)
    if cost and cost.get("site_of_care_mix"):
        return {str(k): float(v) for k, v in cost["site_of_care_mix"].items()}, "cost_metrics"
    return {}, "none"


async def site_of_care_distribution(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> dict[str, float]:
    mix, _ = await resolve_site_of_care_mix(db, provider_id, start, end)
    return mix


async def monthly_in_network_trend(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> list[dict[str, Any]]:
    month_key = _month_bucket(Claim.service_from, _dialect_name(db))
    q = (
        select(
            month_key.label("month"),
            func.sum(case((Claim.in_network.is_(True), 1), else_=0)),
            func.count(Claim.id),
        )
        .where(
            Claim.provider_id == provider_id,
            Claim.service_from >= start,
            Claim.service_from <= end,
        )
        .group_by(month_key)
        .order_by(month_key)
    )
    rows = (await db.execute(q)).all()
    return [
        {
            "month": str(m),
            "in_network_pct": float(inn or 0) / float(tot) if tot else 0.0,
            "claim_count": int(tot or 0),
        }
        for m, inn, tot in rows
    ]


async def monthly_site_of_care_trend(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> list[dict[str, Any]]:
    month_key = _month_bucket(Encounter.encounter_date, _dialect_name(db))
    q = (
        select(month_key.label("month"), Encounter.site_of_care, func.count(Encounter.id))
        .where(
            Encounter.provider_id == provider_id,
            Encounter.encounter_date >= start,
            Encounter.encounter_date <= end,
        )
        .group_by(month_key, Encounter.site_of_care)
        .order_by(month_key)
    )
    rows = (await db.execute(q)).all()
    by_month: dict[str, dict[str, int]] = {}
    for m, soc, cnt in rows:
        key = str(m)
        by_month.setdefault(key, {})
        by_month[key][str(soc)] = int(cnt)
    out: list[dict[str, Any]] = []
    for month in sorted(by_month.keys()):
        counts = by_month[month]
        total = sum(counts.values()) or 1
        out.append(
            {
                "month": month,
                "mix": {k: v / total for k, v in counts.items()},
                "encounter_count": total,
            }
        )
    if not out:
        mix, _ = await resolve_site_of_care_mix(db, provider_id, start, end)
        if mix:
            out.append(
                {
                    "month": end.strftime("%Y-%m"),
                    "mix": mix,
                    "encounter_count": 0,
                }
            )
    return out


async def peer_network_comparison(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> dict[str, Any]:
    res = await db.execute(
        select(Provider)
        .where(Provider.id == provider_id)
        .options(selectinload(Provider.specialty), selectinload(Provider.group), selectinload(Provider.network))
    )
    prov = res.scalar_one_or_none()
    if not prov:
        return {}

    peer_filters = [Provider.id != provider_id]
    if prov.specialty_id:
        peer_filters.append(Provider.specialty_id == prov.specialty_id)
    if prov.region_code:
        peer_filters.append(Provider.region_code == prov.region_code)

    peer_ids = list((await db.execute(select(Provider.id).where(*peer_filters))).scalars().all())
    group_peer_ids: list[UUID] = []
    if prov.group_id:
        group_peer_ids = list(
            (
                await db.execute(
                    select(Provider.id).where(Provider.group_id == prov.group_id, Provider.id != provider_id)
                )
            )
            .scalars()
            .all()
        )

    provider_inn, _ = await compute_claim_network_mix(db, provider_id, start, end)
    provider_mix = await site_of_care_distribution(db, provider_id, start, end)
    provider_op = provider_mix.get("OP", 0.0)

    peer_inn: list[float] = []
    peer_op: list[float] = []
    for pid in peer_ids:
        inn, tot = await compute_claim_network_mix(db, pid, start, end)
        if tot:
            peer_inn.append(inn)
        mix = await site_of_care_distribution(db, pid, start, end)
        if mix:
            peer_op.append(mix.get("OP", 0.0))

    group_inn: list[float] = []
    for pid in group_peer_ids:
        inn, tot = await compute_claim_network_mix(db, pid, start, end)
        if tot:
            group_inn.append(inn)

    def percentile(value: float, population: list[float]) -> float | None:
        if not population:
            return None
        below = sum(1 for v in population if v < value)
        return round(100.0 * below / len(population), 1)

    return {
        "specialty": prov.specialty.name if prov.specialty else None,
        "region_code": prov.region_code,
        "group_name": prov.group.name if prov.group else None,
        "network_name": prov.network.name if prov.network else None,
        "provider": {
            "in_network_pct": provider_inn,
            "op_share": provider_op,
            "site_of_care_mix": provider_mix,
        },
        "peer_cohort": {
            "count": len(peer_ids),
            "median_in_network_pct": float(median(peer_inn)) if peer_inn else None,
            "median_op_share": float(median(peer_op)) if peer_op else None,
            "in_network_percentile": percentile(provider_inn, peer_inn),
            "op_share_percentile": percentile(provider_op, peer_op),
        },
        "group_cohort": {
            "count": len(group_peer_ids),
            "median_in_network_pct": float(median(group_inn)) if group_inn else None,
        },
    }


async def latest_cost_metrics(db: AsyncSession, provider_id: UUID) -> dict[str, Any] | None:
    row = (
        await db.execute(
            select(CostMetric)
            .where(CostMetric.provider_id == provider_id)
            .order_by(CostMetric.period_end.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if not row:
        return None
    return {
        "period_start": row.period_start.isoformat(),
        "period_end": row.period_end.isoformat(),
        "pmpm": float(row.pmpm) if row.pmpm is not None else None,
        "per_encounter": float(row.per_encounter) if row.per_encounter is not None else None,
        "in_network_pct": float(row.in_network_pct) if row.in_network_pct is not None else None,
        "ip_op_ratio": float(row.ip_op_ratio) if row.ip_op_ratio is not None else None,
        "site_of_care_mix": row.site_of_care_mix or {},
    }


async def network_contract_context(db: AsyncSession, provider_id: UUID) -> dict[str, Any]:
    res = await db.execute(
        select(Provider)
        .where(Provider.id == provider_id)
        .options(selectinload(Provider.network), selectinload(Provider.specialty), selectinload(Provider.group))
    )
    prov = res.scalar_one_or_none()
    if not prov:
        return {}

    contract = None
    if prov.network_id:
        contract = (
            await db.execute(
                select(Contract)
                .where(Contract.network_id == prov.network_id)
                .order_by(Contract.effective_from.desc())
                .limit(1)
            )
        ).scalar_one_or_none()

    net = prov.network
    return {
        "provider_name": prov.name,
        "npi": prov.npi,
        "network": {
            "id": str(net.id) if net else None,
            "name": net.name if net else None,
            "product_line": net.product_line if net else None,
        },
        "contract": {
            "id": str(contract.id) if contract else None,
            "name": contract.name if contract else None,
            "effective_from": contract.effective_from.isoformat() if contract else None,
            "effective_to": contract.effective_to.isoformat() if contract and contract.effective_to else None,
        },
        "specialty": prov.specialty.name if prov.specialty else None,
        "group": prov.group.name if prov.group else None,
    }


async def top_out_of_network_claims(
    db: AsyncSession, provider_id: UUID, start: date, end: date, *, limit: int = 8
) -> list[dict[str, Any]]:
    rows = (
        await db.execute(
            select(Claim)
            .where(
                Claim.provider_id == provider_id,
                Claim.in_network.is_(False),
                Claim.service_from >= start,
                Claim.service_from <= end,
            )
            .order_by(Claim.total_allowed.desc())
            .limit(limit)
        )
    ).scalars().all()
    return [
        {
            "id": str(c.id),
            "claim_number": c.claim_number,
            "service_from": c.service_from.isoformat(),
            "total_allowed": float(c.total_allowed),
            "total_paid": float(c.total_paid),
            "claim_type": c.claim_type,
        }
        for c in rows
    ]


async def encounters_by_facility(
    db: AsyncSession, provider_id: UUID, start: date, end: date, *, limit: int = 10
) -> list[dict[str, Any]]:
    q = (
        select(Facility.name, func.count(Encounter.id))
        .join(Facility, Facility.id == Encounter.facility_id)
        .where(
            Encounter.provider_id == provider_id,
            Encounter.encounter_date >= start,
            Encounter.encounter_date <= end,
        )
        .group_by(Facility.name)
        .order_by(func.count(Encounter.id).desc())
        .limit(limit)
    )
    rows = (await db.execute(q)).all()
    total = sum(int(c) for _, c in rows) or 1
    return [
        {"facility": name or "Unknown", "encounters": int(cnt), "share": float(cnt) / total}
        for name, cnt in rows
    ]


def benchmark_gap(value: float, benchmark: Decimal | float | None) -> float | None:
    if benchmark is None:
        return None
    b = float(benchmark)
    if b == 0:
        return None
    return (value - b) / b * 100.0


def estimate_steerage_opportunity(
    *,
    in_network_pct: float,
    target_in_network_pct: float,
    oon_allowed_total: float,
    claim_count: int,
) -> dict[str, float]:
    gap = max(0.0, target_in_network_pct - in_network_pct)
    steerage_from_oon = oon_allowed_total * gap if gap > 0 else 0.0
    # Conservative proxy when OON dollars are thin but gap remains
    volume_proxy = claim_count * 420.0 * gap
    return {
        "gap_to_target_pct": round(gap * 100.0, 2),
        "estimated_steerage_usd": round(max(steerage_from_oon, volume_proxy * 0.15), 2),
        "oon_exposure_usd": round(oon_allowed_total, 2),
    }


def network_performance_index(
    *,
    in_network_pct: float,
    target_in_network_pct: float,
    op_share: float,
    peer_op_median: float | None,
) -> float:
    inn_score = min(1.0, in_network_pct / target_in_network_pct) if target_in_network_pct > 0 else in_network_pct
    if peer_op_median is not None:
        op_dev = abs(op_share - peer_op_median)
        op_score = max(0.0, 1.0 - op_dev * 2.5)
    else:
        op_score = 0.75
    return round(inn_score * 0.62 + op_score * 0.38, 3)


async def benchmark_rows_with_gaps(
    db: AsyncSession,
    *,
    in_network_pct: float,
    ip_op_ratio: float | None,
    site_of_care_mix: dict[str, float],
) -> list[dict[str, Any]]:
    rows = (await db.execute(select(Benchmark))).scalars().all()
    out: list[dict[str, Any]] = []
    for b in rows:
        actual: float | None = None
        if b.metric_key == "in_network_target_pct":
            actual = in_network_pct
        elif b.metric_key == "ip_op_ratio_target":
            actual = ip_op_ratio
        elif b.metric_key.startswith("site_of_care_"):
            site = b.metric_key.replace("site_of_care_", "").upper()
            actual = site_of_care_mix.get(site)
        gap = benchmark_gap(actual, float(b.value)) if actual is not None else None
        out.append(
            {
                "metric_key": b.metric_key,
                "segment": b.segment,
                "value": float(b.value),
                "actual": actual,
                "gap_pct": gap,
            }
        )
    return out


async def oon_allowed_total(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> float:
    val = await db.scalar(
        select(func.coalesce(func.sum(Claim.total_allowed), 0)).where(
            Claim.provider_id == provider_id,
            Claim.in_network.is_(False),
            Claim.service_from >= start,
            Claim.service_from <= end,
        )
    )
    return float(val or 0)


async def network_summary_for_provider(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> NetworkMixSummary:
    inn_pct, _ = await compute_claim_network_mix(db, provider_id, start, end)
    ip, op = await compute_ip_op_encounters(db, provider_id, start, end)
    ratio = float(ip) / float(op) if op else None
    mix = await site_of_care_distribution(db, provider_id, start, end)
    return NetworkMixSummary(
        provider_id=provider_id,
        in_network_pct=inn_pct,
        ip_op_ratio=ratio,
        site_of_care_mix=mix,
    )


async def build_network_dashboard(
    db: AsyncSession, provider_id: UUID, start: date, end: date
) -> dict[str, Any]:
    summary = await network_summary_for_provider(db, provider_id, start, end)
    inn_pct, claim_count = await compute_claim_network_mix(db, provider_id, start, end)
    peers = await peer_network_comparison(db, provider_id, start, end)
    cost = await latest_cost_metrics(db, provider_id)
    context = await network_contract_context(db, provider_id)
    benchmarks = await benchmark_rows_with_gaps(
        db,
        in_network_pct=summary.in_network_pct,
        ip_op_ratio=summary.ip_op_ratio,
        site_of_care_mix=summary.site_of_care_mix,
    )

    target_row = next((b for b in benchmarks if b["metric_key"] == "in_network_target_pct"), None)
    target_inn = float(target_row["value"]) if target_row else 0.92
    peer_op = peers.get("peer_cohort", {}).get("median_op_share")
    op_share = summary.site_of_care_mix.get("OP", 0.0)
    oon_total = await oon_allowed_total(db, provider_id, start, end)
    steerage = estimate_steerage_opportunity(
        in_network_pct=inn_pct,
        target_in_network_pct=target_inn,
        oon_allowed_total=oon_total,
        claim_count=claim_count,
    )
    perf_idx = network_performance_index(
        in_network_pct=inn_pct,
        target_in_network_pct=target_inn,
        op_share=op_share,
        peer_op_median=peer_op,
    )
    mix, mix_source = await resolve_site_of_care_mix(db, provider_id, start, end)

    return {
        "provider_id": str(provider_id),
        "window": {"start": start.isoformat(), "end": end.isoformat()},
        "in_network_pct": summary.in_network_pct,
        "ip_op_ratio": summary.ip_op_ratio,
        "site_of_care_mix": mix,
        "site_of_care_mix_source": mix_source,
        "claim_count": claim_count,
        "benchmarks": benchmarks,
        "network_performance_index": perf_idx,
        "in_network_target_pct": target_inn,
        "in_network_gap_pct": benchmark_gap(inn_pct, target_inn),
        "steerage": steerage,
        "peer_comparison": peers,
        "cost_metrics": cost,
        "contract_context": context,
        "trends": {
            "monthly_in_network": await monthly_in_network_trend(db, provider_id, start, end),
            "monthly_site_of_care": await monthly_site_of_care_trend(db, provider_id, start, end),
        },
        "operational": {
            "encounters_by_facility": await encounters_by_facility(db, provider_id, start, end),
            "top_out_of_network_claims": await top_out_of_network_claims(db, provider_id, start, end),
        },
    }
