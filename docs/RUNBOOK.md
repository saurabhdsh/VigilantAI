# Operations runbook (starter)

## Services

- **api**: FastAPI (`uvicorn vigilant_platform.main:app`)  
- **worker**: Redis Streams consumer (`python worker/event_consumer.py`)  
- **postgres**: System of record  
- **redis**: Streams + cache abstraction  

## Health

- `GET /health` — process alive  
- `GET /ready` — extend with DB/Redis checks in production  

## Configuration

Environment variables (see `vigilant_platform/config.py`):

- `DATABASE_URL` — async SQLAlchemy URL (`postgresql+asyncpg://...`)  
- `REDIS_URL` — Redis for event bus  
- `SECRET_KEY` — JWT signing (rotate per environment)  
- `OPENAI_API_KEY` — optional; enables LLM path in copilot when `LLM_ENABLED=true`  

## Failure modes

- **DB unavailable**: API returns 500 on routes using `get_db`; add readiness gate.  
- **Redis unavailable**: ingestion publish fails; worker idle; implement retry/DLQ.  
- **Agent workflow error**: `AgentRun.status` should capture failure (extend orchestrator).  

## Replay

- Re-drive events from stream with consumer group reset (Redis `XINFO`, `XREADGROUP`).  
- Batch replay: re-submit ingestion with new idempotency key after purging derived facts (governance required).  
