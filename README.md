# TCS Vigilant AI

Enterprise **agentic AI platform** for **Provider Behavior Tracking & Insights**: continuous ingestion, multi-layer analytics, governed multi-agent orchestration, evidence-backed recommendations, HITL, audit, and outcome feedback.

## Repository layout

| Path | Purpose |
|------|---------|
| `backend/vigilant_platform` | Domain models, analytics engines, agents, orchestration, APIs |
| `backend/scripts/seed_data.py` | Sample seed data for journeys A–D |
| `backend/worker/event_consumer.py` | Redis Streams consumer (Kafka-compatible adapter pattern) |
| `frontend` | Minimal React UI exposing required **visibility** (not a styling exercise) |
| `docs/` | Architecture, sequences, data model, runbooks |
| `backend/docs/CODING_ENGINE.md` | Coding intensity & upcoding detection engine (APIs, events, schema) |

## Quick start (Docker)

Use this when you want **PostgreSQL + Redis + event worker** in containers (closer to production than local SQLite).

**Prerequisites:** Docker Engine / Docker Desktop with Compose v2.

From the repo root:

```bash
cd VigilantAI
docker compose up --build
```

**What starts**

| Service | Role |
|--------|------|
| `postgres` | Database (`vigilant` / `vigilant` user) on port **5432** |
| `redis` | Redis for streams / worker on **6379** |
| `api` | FastAPI — runs `seed_data.py` then **uvicorn** (no `--reload`) |
| `worker` | Redis Streams consumer |
| `web` | Static UI + nginx proxy to the API |

**URLs**

- API + docs: **http://localhost:8000** (`/docs`)
- Web UI: **http://localhost:5173** (nginx proxies `/auth`, `/dashboard`, etc. to `api:8000`)

**Login (after seed):** `admin@example.com` / `ChangeMe!Vigilant1`

**Environment (optional)** — create a `.env` next to `docker-compose.yml` or export:

- `SECRET_KEY` — JWT signing (defaults to a dev string in compose)

The API container sets `DATABASE_URL` to **Postgres** and `REDIS_URL` to the **redis** service (not SQLite). Your local `python scripts/run_backend.py` path uses **SQLite** by default; Docker Compose does **not** use that file DB.

**Useful commands**

```bash
docker compose logs -f api      # API logs
docker compose down             # Stop and remove containers (volume `pgdata` keeps DB data)
docker compose down -v          # Also delete Postgres data volume
```

**Frontend dev against Docker API:** run `npm run dev` in `frontend/` and set `VIGILANT_API_ORIGIN=http://127.0.0.1:8000` if the Vite proxy is not used.

## Local development (backend) — one command, no Docker

From the **`backend`** directory (after `pip install -e ".[dev]"` once):

```bash
cd backend
python scripts/run_backend.py
```

This sets defaults internally (**no `export`** needed): **SQLite** at `backend/data/vigilant.db`, **no Redis**, runs **seed**, then **uvicorn** on `http://127.0.0.1:8000`.

Equivalent after editable install:

```bash
vigilant-backend
```

**Optional:** use Postgres and/or Redis by setting `DATABASE_URL` and `REDIS_URL` in the environment or a `backend/.env` file (see `backend/.env.example`). For Postgres-only Docker:

```bash
docker run -d --name vigilant-pg -p 5432:5432 \
  -e POSTGRES_USER=vigilant -e POSTGRES_PASSWORD=vigilant -e POSTGRES_DB=vigilant \
  postgres:16-alpine
export DATABASE_URL=postgresql+asyncpg://vigilant:vigilant@localhost:5432/vigilant
export REDIS_URL=redis://127.0.0.1:6379/0
python scripts/run_backend.py
```

Check **`GET /ready`** — it reports database connectivity (SQLite or Postgres).

## Local development (frontend)

**Start the API before the UI** (Vite proxies `/auth`, `/dashboard`, etc. to `http://127.0.0.1:8000`). If you only run `npm run dev` and see `http proxy error ... ECONNREFUSED`, the backend is not listening — start it in another terminal (see “Local development (backend)” above).

```bash
cd frontend
npm install
npm run dev
```

Optional: copy `frontend/.env.example` to `frontend/.env` and set `VIGILANT_API_ORIGIN` if the API runs on another host/port.

To call the API directly from the browser (no proxy), set `VITE_API_BASE=http://127.0.0.1:8000` in `frontend/.env` and rebuild; the app uses that for `fetch` URLs.

## Phases delivered

See `docs/PHASES.md` for mapping to the requested Phase 1–5 deliverables.

## Compliance & governance

- RBAC on sensitive routes (`admin`, `analyst`, `reviewer`, `read_only` planned)
- Audit service for mutations and HITL decisions
- Agent runs store **trace logs**; recommendations link **evidence artifact IDs**
- LLM use is **optional** and limited to copilot narrative synthesis with citations

## License

Proprietary — TCS Vigilant AI internal platform scaffold.
