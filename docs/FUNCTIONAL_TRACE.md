# Functional requirements trace — Coding Intensity & Upcoding Engine

This document maps [`functional.md`](../functional.md) (coding behavior analysis & policy actioning) to the current VigilantAI codebase. Status: **Done** | **Partial** | **Gap**.

---

## 1. Claim-level anomaly detection

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Evaluate claims / lines for suspicious coding intensity | Partial | Stored results: `ClaimAnomalyAnalysis` in [`backend/vigilant_platform/db/models.py`](../backend/vigilant_platform/db/models.py) — APIs read rows in [`backend/vigilant_platform/api/routes/coding_intelligence.py`](../backend/vigilant_platform/api/routes/coding_intelligence.py) (`/claims/workbench`, `/claims/{id}/anomaly`). |
| Detect inflation, modifiers, units, dx–proc, POS shifts | Partial | Represented in `rule_hits` / `line_evaluations` JSON when present; **no** checked-in `claim_anomaly_service.py` to compute rules on every ingest. |
| Claim-level & provider-level suspicion scores | Partial | `claim_suspicion_score` on analysis rows; provider context via `provider_id` on analyses. |

**Gap:** Add a deterministic scoring module + call it from ingestion/events; expand rules to match full taxonomy.

---

## 2. Provider behavior pattern engine

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Longitudinal profiles | Partial | Model: `ProviderBehaviorProfile` in `db/models.py`. API: `GET /coding-intelligence/providers/{id}/behavior-profile` in `coding_intelligence.py`. |
| Coding mix over time | Partial | `coding_mix` JSON on profile; seed in [`backend/scripts/seed_data.py`](../backend/scripts/seed_data.py). |
| Denials, pends, appeals, overturns, reimbursement, policy events | Partial | Counts + `ClaimAdjudicationEvent` model; linkage API: `.../denial-pend-appeal-linkage`. |
| Repeated patterns & drift | Partial | `drift_flags` / `scores` on profile when populated (seed or future pipeline). |

**Gap:** Scheduled or event-driven profile refresh service; richer drift statistics.

---

## 3. Peer comparison and benchmarking

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Compare to peers (specialty, geo, facility, network, product) | Partial | Peer intensity & z-score: [`backend/vigilant_platform/analytics/coding_intensity.py`](../backend/vigilant_platform/analytics/coding_intensity.py) (specialty-scoped peers). Endpoints: `.../peer-comparison`, `.../coding-intensity-trend`, `.../financial-impact/{id}` in `coding_intelligence.py`. |
| Outside expected distribution | Partial | `outside_expected_band` style logic via \|z\| thresholds in peer comparison response. |

**Gap:** Explicit peer cells for geography / facility type / payer product (`PeerBenchmarkCell` model exists; population pipeline optional).

---

## 4. Root cause reasoning

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Causes (upcoding, documentation, education, EHR, contract, complexity, policy gap) | Partial | Agent: `root_cause_analysis_agent` in [`backend/vigilant_platform/agents/implementations.py`](../backend/vigilant_platform/agents/implementations.py). |
| Evidence-backed traceability | Partial | `explanation_traceability_agent`; evidence artifacts pattern; `GET .../explanations/{analysis_id}`. |

**Gap:** Standalone deterministic RCA module + tests; stronger link from API to hypothesis catalog.

---

## 5. Policy gap detection

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Repeated rejected/missed scenarios | Partial | Model: `PolicyGapFinding`. API: `GET /coding-intelligence/policy-gaps`. Seed example in `seed_data.py`. |
| Recommend rule/policy updates + rationale | Partial | `recommendation`, `business_rationale` fields on findings. |

**Gap:** Batch job aggregating denials into gaps (service + scheduler or worker hook).

---

## 6. Intervention recommendation engine

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Next-best actions from severity, confidence, recurrence, financial risk | Partial | [`backend/vigilant_platform/services/recommendation_service.py`](../backend/vigilant_platform/services/recommendation_service.py); coding-type recs surfaced via `GET .../interventions/queue`. |
| Actions: monitor, outreach, education, audit, prepay review, policy, contract, SIU | Partial | `Recommendation.rec_type` conventions (e.g. `coding_*`); not all types guaranteed seeded. |

**Gap:** Dedicated intervention scoring module persisting `intervention_priority_score` consistently.

---

## 7. Closed-loop action tracking

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Accepted / rejected / completed | Partial | `RecommendationLifecycleEvent` + `POST /coding-intelligence/recommendations/{id}/lifecycle` in `coding_intelligence.py`. |
| Post-action: denial rate, intensity, reimbursement, behavior | Partial | `ActionOutcomeSnapshot` + `GET .../outcomes/{intervention_id}`; HITL history: `GET .../reviews/history`. |

**Gap:** Automated outcome measurement jobs after interventions; learning loop metrics.

---

## 8. Real-time / event-driven support

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Trigger on submit, denial, pend, appeal, reimbursement change | Gap | [`backend/vigilant_platform/events/bus.py`](../backend/vigilant_platform/events/bus.py) + [`events/contracts.py`](../backend/vigilant_platform/events/contracts.py) — ingestion publishes `claims.ingested` from [`ingestion_service.py`](../backend/vigilant_platform/services/ingestion_service.py). |
| Async investigations & alerts | Partial | `Alert` model; worker exists but see gap below. |

**Gap:** [`backend/worker/event_consumer.py`](../backend/worker/event_consumer.py) currently **acks only** (no pipeline invoke). Add `workflows/coding_intelligence_pipeline.py` (or equivalent) and wire worker + optional lifecycle event types in `contracts.py`.

---

## 9. Backend services / modules (named decomposition)

| Name in §9 | Status | Implementation note |
|------------|--------|---------------------|
| claim-anomaly-service | Partial | Logic not split as separate package; use `coding_intelligence` routes + future `services/claim_anomaly_service.py`. |
| coding-intensity-service | Partial | [`analytics/coding_intensity.py`](../backend/vigilant_platform/analytics/coding_intensity.py) + `_scores_dict` in `coding_intelligence.py`. |
| provider-pattern-service | Partial | Profile model + GET behavior-profile; no dedicated module file. |
| peer-benchmark-service | Partial | Peer z in analytics; `PeerBenchmarkCell` model optional. |
| policy-gap-service | Partial | Policy gap reads; no standalone refresh service. |
| intervention-recommendation-service | Partial | `recommendation_service.py` + intervention queue route. |
| action-outcome-service | Partial | Outcomes via `ActionOutcomeSnapshot` + GET outcomes endpoint. |

---

## 10. Data & intelligence requirements

| Requirement | Status | Where in code |
|-------------|--------|----------------|
| Longitudinal profiles | Partial | `ProviderBehaviorProfile`. |
| Scores: intensity, reimbursement risk, peer deviation, policy gap, intervention priority | Partial | Computed in API (`_scores_dict`), policy gap from DB; intervention priority not centralized. |
| Rules + stats + anomaly; LLM only for narrative | Partial | Agents/rules/stats; copilot LLM optional in [`copilot`](../backend/vigilant_platform/api/routes/copilot.py). |
| No LLM for deterministic financial / core anomaly scoring | Partial | Policy: keep scoring in code paths in `coding_intelligence` + analytics. |

---

## 11. UI visibility (no visual design spec)

| Surface | Status | Where in code |
|---------|--------|----------------|
| All listed views (workbench, profile, trend, linkage, peer, policy gaps, queue, reviews, financial, outcomes, trace) | Done | [`frontend/src/pages/CodingIntelligencePage.jsx`](../frontend/src/pages/CodingIntelligencePage.jsx) → `/coding-intelligence/*` APIs. |
| Global provider scope | Done | [`frontend/src/components/ProviderScopeSelect.jsx`](../frontend/src/components/ProviderScopeSelect.jsx) + [`TopBar.jsx`](../frontend/src/shell/TopBar.jsx). |

---

## 12. Deliverables

| Deliverable | Status | Where in code |
|-------------|--------|----------------|
| Domain models & schema | Partial | `db/models.py` (+ create_all / migrations via app). |
| APIs | Partial | `coding_intelligence.py`, `providers.py`, existing routes. |
| Workflows / events | Partial | Orchestrator [`agents/orchestrator.py`](../backend/vigilant_platform/agents/orchestrator.py); **pipeline module missing** for full closed-loop. |
| Agent orchestration updates | Partial | [`agents/implementations.py`](../backend/vigilant_platform/agents/implementations.py), registry. |
| Seed data | Partial | [`backend/scripts/seed_data.py`](../backend/scripts/seed_data.py). |
| Tests | Gap | [`backend/tests/`](../backend/tests/) — minimal; expand for coding engine. |
| Documentation | Partial | This file + [`docs/ARCHITECTURE.md`](ARCHITECTURE.md), etc. |
| Mermaid diagrams | Partial | See [`docs/AGENT_WORKFLOWS.md`](AGENT_WORKFLOWS.md) / architecture docs; add engine-specific diagrams as needed. |

---

## Closed-loop target flow

```text
claim event → analysis → provider pattern → explanation → recommendation → HITL → intervention → outcome tracking → learning
```

**Current:** APIs + models + UI + agents support most steps; **worker → pipeline → automatic analysis** is the main integration gap.

---

## Related references

- Product requirements: [`functional.md`](../functional.md)
- Wider platform: [`req.md`](../req.md)
- Architecture: [`docs/ARCHITECTURE.md`](ARCHITECTURE.md)
- API index: [`docs/API_CONTRACTS.md`](API_CONTRACTS.md)
