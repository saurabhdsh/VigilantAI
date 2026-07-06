# Coding intensity engine — architecture

Deterministic **claim anomaly → provider profile → peer context → actions** pipeline. Scoring and rules run without LLMs; optional narrative layers stay separate.

## Mermaid — runtime flow

```mermaid
flowchart LR
  subgraph ingest["Ingestion"]
    A[claims batch] --> B[(DB)]
    B --> C[publish claims.ingested]
  end
  subgraph pipeline["Coding intelligence pipeline"]
    D[claim_anomaly_service] --> E[provider_pattern_service]
    E --> F[coding_action_trigger_service]
  end
  C --> G[async worker optional]
  B --> D
  ingest --> pipeline
  F --> H[(recommendations)]
  D --> I[(claim_anomaly_analyses)]
  E --> J[(provider_behavior_profiles)]
```

## Mermaid — investigation loop

```mermaid
sequenceDiagram
  participant W as Workbench UI
  participant API as /coding-intelligence/*
  participant DB as Persistence
  W->>API: GET claims/workbench
  API->>DB: latest analyses + scores
  W->>API: POST investigations
  API->>DB: coding_investigation_cases
  W->>API: PATCH investigations/{id}
  API->>DB: outcome + notes
```

## Services

| Module | Role |
|--------|------|
| `services/claim_anomaly_service.py` | Line-level rules (units, modifiers, dx, POS), composite scores, root-cause hypotheses |
| `services/coding_intensity_service.py` | Expose persisted composite fields for APIs |
| `services/provider_pattern_service.py` | Rolling profile: mix, adjudication counts, peer z |
| `services/peer_benchmark_service.py` | Multi-segment peer key + percentile + benchmark cells |
| `services/investigation_service.py` | `CodingInvestigationCase` CRUD helpers |
| `services/coding_action_trigger_service.py` | Next-best `coding_*` recommendations from thresholds |
| `analytics/coding_drift.py` | MoM / QoQ intensity and code-family migration |
| `workflows/coding_intelligence_pipeline.py` | Orchestrates anomaly + profile + optional rec |

## APIs (selected)

- `GET /coding-intelligence/claims/workbench` — flagged claims with composite scores
- `POST /coding-intelligence/runs/claim/{claim_id}` — run pipeline on demand
- `GET /coding-intelligence/providers/{id}/drift` — trend / drift series
- `GET /coding-intelligence/providers/{id}/peer-comparison` — enriched peer + percentile
- `GET /coding-intelligence/providers/{id}/recommendation-summary` — header bundle
- `GET|POST|PATCH /coding-intelligence/investigations` — operational cases

## Persistence

- `claim_anomaly_analyses` — `statistical_scores` holds composite metrics and `root_cause_hypotheses`
- `coding_investigation_cases` — reviewer workflow (notes, TP/FP/inconclusive, linked actions)
- `coding_analysis_runs` — pipeline status and `stage_states`

## Ingestion vs manual run

Batch ingestion calls the pipeline with **`emit_actions=False`** so every ingest still refreshes anomaly rows and provider profiles without flooding the recommendation queue. Use **`POST /coding-intelligence/runs/claim/{claim_id}`** (or wire the worker) to emit next-best actions when severity thresholds are met. Duplicate recommendations for the same `analysis_id` are suppressed in `coding_action_trigger_service`.

See also [`FUNCTIONAL_TRACE.md`](FUNCTIONAL_TRACE.md) and [`API_CONTRACTS.md`](API_CONTRACTS.md).
