"""Composite coding intensity scores — deterministic aggregation (no LLM)."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from vigilant_platform.db.models import ClaimAnomalyAnalysis


def composite_from_analysis(row: ClaimAnomalyAnalysis | None) -> dict[str, Any]:
    """Expose persisted composite scores for APIs."""
    if not row or not row.statistical_scores:
        return {}
    keys = (
        "claim_coding_intensity_score",
        "provider_coding_intensity_score",
        "reimbursement_inflation_score",
        "peer_deviation_score",
        "anomaly_confidence_score",
        "financial_impact_score",
        "severity_score",
        "peer_z_score",
        "pattern_vs_oneoff",
        "root_cause_hypotheses",
    )
    out: dict[str, Any] = {}
    for k in keys:
        if k in row.statistical_scores:
            out[k] = row.statistical_scores[k]
    return out


class CodingIntensityService:
    """Deterministic coding intensity shift calculations."""

    def calculateWeightedAverageIntensity(self, rows: list[dict[str, Any]]) -> float:
        weighted_total = 0.0
        freq_total = 0.0
        for row in rows:
            weight = float(row.get("weight", 0))
            frequency = float(row.get("frequency", 0))
            weighted_total += weight * frequency
            freq_total += frequency
        return weighted_total / freq_total if freq_total else 0.0

    def calculateNormalizedIntensity(self, coding_intensity_score: float) -> float:
        return coding_intensity_score * 100.0

    def compareYearOverYear(self, baseline_score: float, comparison_score: float) -> dict[str, float]:
        if baseline_score <= 0:
            pct_shift = 0.0
        else:
            pct_shift = ((comparison_score - baseline_score) / baseline_score) * 100.0
        return {"absolute_shift": comparison_score - baseline_score, "pct_shift": pct_shift}

    def detectShiftDrivers(
        self,
        baseline_rows: list[dict[str, Any]],
        comparison_rows: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        base = {str(r["cpt_code"]): float(r.get("frequency", 0)) for r in baseline_rows}
        comp = {str(r["cpt_code"]): float(r.get("frequency", 0)) for r in comparison_rows}
        out: list[dict[str, Any]] = []
        for code in sorted(set(base) | set(comp)):
            delta = comp.get(code, 0.0) - base.get(code, 0.0)
            out.append({"cpt_code": code, "frequency_delta": delta})
        out.sort(key=lambda x: abs(x["frequency_delta"]), reverse=True)
        return out

    def calculatePeerDeviation(self, score: float, peer_avg_score: float) -> float:
        return score - peer_avg_score

    def calculateFinancialExposure(
        self,
        baseline_paid: Decimal,
        comparison_paid: Decimal,
        denied_amount: Decimal,
        pct_shift: float,
    ) -> dict[str, float]:
        paid_delta = float(comparison_paid - baseline_paid)
        denial_exposure = float(denied_amount)
        # Positive shifts only; post-pay analytics focuses on incremental exposure.
        shift_multiplier = max(pct_shift, 0.0) / 100.0
        estimated = max(0.0, paid_delta * shift_multiplier) + denial_exposure
        return {
            "paid_exposure": round(max(0.0, paid_delta), 2),
            "denial_exposure": round(denial_exposure, 2),
            "total_exposure": round(estimated, 2),
        }

    def generateExplainability(
        self,
        *,
        provider_name: str,
        procedure_range: str,
        baseline_year: int,
        comparison_year: int,
        baseline_score: float,
        comparison_score: float,
        pct_shift: float,
        peer_deviation: float,
        drivers: list[dict[str, Any]],
        cpt_rows: list[dict[str, Any]],
    ) -> dict[str, Any]:
        top_up = [d for d in drivers if d["frequency_delta"] > 0][:3]
        top_down = [d for d in drivers if d["frequency_delta"] < 0][:3]
        return {
            "plain_english": (
                f"{provider_name} shows a {pct_shift:.2f}% coding intensity shift in {procedure_range} "
                f"from {baseline_year} to {comparison_year}. Baseline normalized score was "
                f"{baseline_score:.2f}, comparison was {comparison_score:.2f}, with peer deviation "
                f"of {peer_deviation:.2f} points."
            ),
            "cpt_configuration": cpt_rows,
            "top_upshift_codes": top_up,
            "top_downshift_codes": top_down,
        }
