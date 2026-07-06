from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from vigilant_platform.db.session import engine

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {"status": "ok"}


@router.get("/ready")
async def ready():
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"ready": True, "database": "ok"}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "ready": False,
                "database": "unavailable",
                "detail": str(e),
            },
        )
