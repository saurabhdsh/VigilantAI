# API contracts (summary)

Authoritative contracts live in **OpenAPI** at `/docs` when the API is running.

## Auth

- `POST /auth/login` — `{ "email", "password" }` → `{ "access_token", "token_type" }`  
- `POST /auth/register` — optional bootstrap  

## Dashboard

- `GET /dashboard/summary` — platform summary, alerts, business outcome indices  
- `GET /dashboard/action-queue` — prioritized recommendations  

## Analytics

- `GET /analytics/coding/intensity/{provider_id}` — intensity, peer z-score, reimbursement trend  
- `GET /analytics/network/summary/{provider_id}` — in/out network proxy, IP/OP, site-of-care mix, benchmarks  
- `GET /analytics/digital/profile/{provider_id}` — friction, adoption proxies  
- `GET /analytics/transformation/clusters` — clustering + outlier scores on `FeatureSnapshot`  

## Agents

- `GET /agents/registry` — registered agent ids  
- `GET /agents/runs` — recent `AgentRun` traces  
- `POST /agents/workflows/coding-anomaly` — run DAG, create recommendation  

## Recommendations & HITL

- `GET /recommendations`, `GET /recommendations/{id}`  
- `POST /recommendations/{id}/feedback`  
- `POST /hitl/recommendations/{id}/review`  
- `POST /hitl/recommendations/{id}/investigation`  

## Ingestion

- `POST /ingestion/claims` — batch claims payload; emits `claims.ingested` event  

## Copilot

- `POST /copilot/ask` — governed Q&A over platform context + policy text search  

## Audit

- `GET /audit` — recent audit records (privileged roles)  
