"""Peer benchmarking — specialty/geo/facility/network segments (deterministic)."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from uuid import UUID

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.analytics.coding_intensity import compute_provider_coding_stats, peer_intensity_distribution, z_score
from vigilant_platform.db.models import Claim, Facility, Network, PeerBenchmarkCell, Provider


def peer_segment_key(
    specialty_id: UUID | None,
    region_code: str | None,
    facility_type: str | None,
    product_line: str | None,
    network_id: UUID | None,
) -> str:
    parts = [
        str(specialty_id) if specialty_id else "any",
        region_code or "any",
        facility_type or "any",
        product_line or "any",
        str(network_id) if network_id else "any",
    ]
    return "|".join(parts)


async def peer_comparison_enriched(
    db: AsyncSession,
    provider_id: UUID,
    window_days: int = 90,
) -> dict[str, Any]:
    end = date.today()
    start = end - timedelta(days=window_days)
    stats = await compute_provider_coding_stats(db, provider_id, start, end)
    prov = await db.get(Provider, provider_id)
    specialty_id = prov.specialty_id if prov else None
    peers, peer_ids = await peer_intensity_distribution(db, specialty_id, start, end)
    z = z_score(stats.intensity_proxy, peers)

    facility_type = None
    if prov:
        cq = (
            select(Claim.facility_id)
            .where(Claim.provider_id == provider_id, Claim.facility_id.isnot(None))
            .limit(1)
        )
        fid = (await db.execute(cq)).scalar_one_or_none()
        if fid:
            fac = await db.get(Facility, fid)
            if fac:
                facility_type = fac.place_of_service or "unknown"

    product_line = None
    if prov and prov.network_id:
        net = await db.get(Network, prov.network_id)
        if net:
            product_line = net.product_line

    seg = peer_segment_key(
        specialty_id,
        prov.region_code if prov else None,
        facility_type,
        product_line,
        prov.network_id if prov else None,
    )

    percentile = 50.0
    if peers.size > 0:
        percentile = float(np.sum(peers <= stats.intensity_proxy) / peers.size * 100.0)

    bench = (
        await db.execute(
            select(PeerBenchmarkCell)
            .where(PeerBenchmarkCell.segment_key == seg, PeerBenchmarkCell.metric_key == "coding_intensity_proxy")
            .order_by(PeerBenchmarkCell.period_end.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    return {
        "provider_id": str(provider_id),
        "segment_key": seg,
        "metric_key": "coding_intensity_proxy",
        "provider_value": stats.intensity_proxy,
        "peer_z_score": z,
        "peer_sample_size": int(peers.size),
        "peer_ids_count": len(peer_ids),
        "percentile_among_specialty_peers": round(percentile, 2),
        "outside_expected_band": abs(z) >= 2.0,
        "benchmark_cell": (
            {
                "p50": float(bench.p50) if bench and bench.p50 is not None else None,
                "p90": float(bench.p90) if bench and bench.p90 is not None else None,
                "p95": float(bench.p95) if bench and bench.p95 is not None else None,
                "mean": float(bench.mean) if bench and bench.mean is not None else None,
                "sample_size": bench.sample_size if bench else None,
            }
            if bench
            else None
        ),
    }
