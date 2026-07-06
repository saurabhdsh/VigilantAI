from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.api.deps import CurrentUser, get_db
from vigilant_platform.db.models import Provider, Recommendation
from vigilant_platform.services.copilot_service import answer_query, list_llm_providers

router = APIRouter(prefix="/copilot", tags=["copilot"])


class CopilotAsk(BaseModel):
    question: str
    provider_id: str | None = None
    llm_provider: str | None = None


@router.get("/providers")
async def llm_providers(_user: CurrentUser):
    return list_llm_providers()


@router.post("/ask")
async def ask(
    body: CopilotAsk,
    db: Annotated[AsyncSession, Depends(get_db)],
    _user: CurrentUser,
):
    ctx: dict[str, Any] = {"recommendations": []}

    if body.provider_id and body.provider_id.strip():
        try:
            pid = UUID(body.provider_id.strip())
            prov = await db.get(Provider, pid)
            if prov:
                ctx["provider_id"] = str(prov.id)
                ctx["provider_summary"] = f"{prov.name} · NPI {prov.npi} · {prov.region_code or 'region n/a'}"
        except ValueError:
            ctx["provider_summary"] = f"(invalid provider_id: {body.provider_id})"

    q = select(Recommendation).order_by(desc(Recommendation.priority_score)).limit(20)
    if ctx.get("provider_id"):
        q = (
            select(Recommendation)
            .where(Recommendation.provider_id == UUID(ctx["provider_id"]))
            .order_by(desc(Recommendation.priority_score))
            .limit(20)
        )
    res = await db.execute(q)
    ctx["recommendations"] = [
        {"id": str(r.id), "title": r.title, "rec_type": r.rec_type, "priority_score": float(r.priority_score)}
        for r in res.scalars().all()
    ]

    return await answer_query(
        db,
        question=body.question.strip(),
        context=ctx,
        llm_provider=body.llm_provider,
    )
