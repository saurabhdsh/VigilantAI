"""Evidence-grounded copilot — OpenAI or Bedrock when configured; never invents platform numbers."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.config import get_settings
from vigilant_platform.services import knowledge_service as ks
from vigilant_platform.services.llm.llm_router import get_llm_router

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are the Vigilant AI evidence-grounded copilot for healthcare payer analytics and coding integrity.

Rules (strict):
- Answer using ONLY the evidence bundle and citations provided below. If something is not in the bundle, say you do not have that data in context.
- Do NOT invent dollar amounts, scores, dates, NPIs, or claim counts. You may restate numbers that appear explicitly in the bundle.
- Prefer short sections with bullets when listing multiple points.
- If policy or benchmark documents are cited, mention their titles when relevant.
- If the bundle is thin, say what is missing and what the user could load (e.g. select a provider in the app) without fabricating data.

Formatting (strict):
- Do NOT use Markdown: no asterisks for bold or italics, no hash headings, no backticks, no underscore emphasis.
- Use plain sentences, blank lines between paragraphs, and lines starting with "- " for bullets.
- For a short label before a paragraph, use "Label:" on its own line, not **Label**.
"""


async def answer_query(
    db: AsyncSession,
    *,
    question: str,
    context: dict[str, Any],
    llm_provider: str | None = None,
) -> dict[str, Any]:
    """Return structured answer with citations from platform context only."""
    settings = get_settings()
    router = get_llm_router()
    policies = await ks.search_policy_keywords(db, question.lower().split()[:12])
    citations = [{"id": str(p.id), "title": p.title, "version": p.version} for p in policies[:8]]

    evidence_lines: list[str] = [
        "## Evidence bundle (platform)",
        f"- User question: {question}",
    ]
    if context.get("provider_summary"):
        evidence_lines.append(f"- Provider (selected in UI): {context['provider_summary']}")
    if context.get("provider_id"):
        evidence_lines.append(f"- Provider id: {context['provider_id']}")
    recs = context.get("recommendations") or []
    if recs:
        evidence_lines.append(f"- Active / queued recommendations in context: {len(recs)}")
        for r in recs[:12]:
            title = r.get("title", "")
            rt = r.get("rec_type", "")
            evidence_lines.append(f"  - [{rt}] {title}")
    else:
        evidence_lines.append("- No recommendation rows were loaded for this request.")

    evidence_lines.append("## Policy / benchmark documents (retrieved for citation)")
    if citations:
        for c in citations:
            evidence_lines.append(f"  - {c.get('title', '')} (v{c.get('version', '')}) id={c.get('id', '')}")
    else:
        evidence_lines.append("  - (none matched keywords in this question)")

    base = "\n".join(evidence_lines)

    llm_used = False
    provider_used: str | None = None
    model_used: str | None = None
    answer_text = _template_fallback(question, base, router=router)

    if router.list_providers():
        try:
            synthesized = await _llm_synthesize(router, question, base, citations, llm_provider=llm_provider)
            if synthesized:
                answer_text = synthesized["text"]
                llm_used = True
                provider_used = synthesized["provider"]
                model_used = synthesized["model"]
            else:
                answer_text = _template_fallback(question, base, llm_failed=True, router=router)
        except ValueError as exc:
            answer_text = _template_fallback(question, base, router=router) + f"\n\n({exc})"
    elif not settings.llm_enabled:
        answer_text = _template_fallback(question, base, router=router) + "\n\n(LLM synthesis is off: set LLM_ENABLED=true.)"

    return {
        "answer": answer_text,
        "citations": citations,
        "trace": {
            "source": "knowledge_service+context",
            "llm": llm_used,
            "provider": provider_used,
            "model": model_used,
        },
    }


def list_llm_providers() -> dict[str, Any]:
    router = get_llm_router()
    return {
        "providers": router.list_providers(),
        "default_provider": router.default_provider(),
    }


def _template_fallback(
    question: str,
    base: str,
    *,
    llm_failed: bool = False,
    router=None,
) -> str:
    if router is None:
        router = get_llm_router()
    providers = router.list_providers()
    if providers:
        hint = "configure OPENAI_API_KEY and/or Bedrock (BEDROCK_ENABLED=true, AWS credentials)"
    else:
        hint = "set OPENAI_API_KEY or enable Bedrock with AWS credentials"

    head = (
        "Summary (LLM unavailable — structured evidence only):\n\n"
        if llm_failed
        else f"Summary (template — {hint} for synthesis):\n\n"
    )
    tail = (
        "\n\n---\n(LLM call failed; check logs and provider credentials. Evidence above is still valid.)"
        if llm_failed
        else "\n\n---\nThis structured bundle matches what the assistant uses as context."
    )
    return head + base + tail


async def _llm_synthesize(
    router,
    question: str,
    evidence_bundle: str,
    citations: list[dict],
    *,
    llm_provider: str | None = None,
) -> dict[str, str] | None:
    try:
        user_content = (
            f"{evidence_bundle}\n\n"
            f"## Citations (reference by title when useful)\n{format_citations(citations)}\n\n"
            f"## User question\n{question}\n\n"
            "Respond in clear prose. Do not add facts not present above."
        )
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ]
        return await router.chat(messages, provider=llm_provider)
    except Exception:
        logger.exception("LLM copilot synthesis failed; falling back to template")
        return None


def format_citations(citations: list[dict]) -> str:
    lines = []
    for c in citations:
        lines.append(f"- {c.get('title', '')} (version {c.get('version', '')})")
    return "\n".join(lines) if lines else "(none)"
