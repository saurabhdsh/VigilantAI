# Phase mapping (requirements → repository)

## Phase 1 — Architecture & design

- `docs/ARCHITECTURE.md` — layers, services, Mermaid diagrams  
- `docs/SEQUENCES.md` — journeys A–D sequence flows  
- `docs/DATA_MODEL.md` — ER-style domain overview  
- `backend/vigilant_platform/db/models.py` — ORM entities & relationships  

## Phase 2 — Core backend foundation

- Ingestion: `vigilant_platform/services/ingestion_service.py`, `api/routes/ingestion.py`, event `claims.ingested`  
- Orchestration: `vigilant_platform/agents/orchestrator.py`, registry, stateful `AgentRun`  
- Knowledge: `vigilant_platform/services/knowledge_service.py`, `PolicyDocument`, `Benchmark`  
- Auth: `vigilant_platform/security/auth.py`, `api/routes/auth.py`  
- Audit: `vigilant_platform/services/audit_service.py`, `api/routes/audit.py`  
- Base APIs: `vigilant_platform/main.py`, routers under `api/routes/`  

## Phase 3 — Steps 1–4 analytics & agents

- Step 1: `analytics/coding_intensity.py`, `api/routes/coding.py`, agent `coding_intensity_analysis_agent`  
- Step 2: `analytics/network.py`, `api/routes/network.py`, agent `network_mix_analysis_agent`  
- Step 3: `analytics/digital.py`, `api/routes/digital.py`, agent `digital_adoption_analysis_agent`  
- Step 4: `analytics/transformation.py`, `api/routes/transformation.py`, clustering/outliers  

## Phase 4 — Recommendations, HITL, outcomes, copilot

- Recommendations: `services/recommendation_service.py`, `api/routes/recommendations.py`  
- HITL: `api/routes/hitl.py`, `HITLReview` model  
- Outcomes: `OutcomeMetric`, `Intervention` models; extend with dedicated `/outcomes` API as needed  
- Copilot: `services/copilot_service.py`, `api/routes/copilot.py`  

## Phase 5 — Tests, docs, containers, seed, scenarios

- Tests: `backend/tests/`  
- Docker: `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`  
- Seed: `backend/scripts/seed_data.py`  
- Runbook: `docs/RUNBOOK.md`  
- API surface: OpenAPI at `/docs`  
