import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from vigilant_platform.api.routes import (
    agents,
    audit,
    auth,
    coding,
    coding_intensity_shift,
    coding_intelligence,
    copilot,
    dashboard,
    digital,
    health,
    hitl,
    ingestion,
    network,
    providers,
    recommendations,
    transformation,
)
from vigilant_platform.config import get_settings
from vigilant_platform.db.session import engine
from vigilant_platform.services.llm.llm_router import get_llm_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("vigilant")

settings = get_settings()

_DB_HELP = (
    "Database is not reachable. Default local dev uses SQLite at ./data/vigilant.db "
    "(run `python scripts/run_backend.py` from backend). For Postgres, start the server "
    "and set DATABASE_URL. See README."
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s (%s)", settings.app_name, settings.environment)
    router = get_llm_router()
    providers = router.list_providers()
    logger.info(
        "LLM providers ready: %s | default: %s",
        len(providers),
        router.default_provider() if providers else "none",
    )
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("Database connection OK")
    except Exception as e:
        logger.error("DATABASE UNAVAILABLE: %s. %s", e, _DB_HELP)
    yield
    logger.info("Shutdown %s", settings.app_name)


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)


@app.exception_handler(OperationalError)
async def db_operational_error(request: Request, exc: OperationalError):
    logger.warning("OperationalError on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(status_code=503, content={"detail": _DB_HELP})


@app.exception_handler(ConnectionRefusedError)
async def connection_refused_handler(request: Request, exc: ConnectionRefusedError):
    """asyncpg can surface raw errno 61 before SQLAlchemy wraps it."""
    logger.warning("Connection refused on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(status_code=503, content={"detail": _DB_HELP})

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(providers.router)
app.include_router(coding.router)
app.include_router(coding_intelligence.router)
app.include_router(coding_intensity_shift.router)
app.include_router(network.router)
app.include_router(digital.router)
app.include_router(transformation.router)
app.include_router(recommendations.router)
app.include_router(hitl.router)
app.include_router(agents.router)
app.include_router(ingestion.router)
app.include_router(audit.router)
app.include_router(copilot.router)


@app.get("/")
async def root():
    return {"service": settings.app_name, "docs": "/docs"}
