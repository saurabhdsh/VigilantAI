"""Redis Streams-backed event bus with idempotent publish helpers."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

import redis.asyncio as redis

from vigilant_platform.config import get_settings
from vigilant_platform.events.contracts import EventEnvelope


def _conn():
    return redis.from_url(get_settings().redis_url, decode_responses=True)


async def publish(stream: str, envelope: EventEnvelope) -> str:
    settings = get_settings()
    if not (settings.redis_url or "").strip():
        return "skipped-no-redis"
    try:
        r = _conn()
        name = f"{settings.event_stream_prefix}:{stream}"
        mid = await r.xadd(name, {"body": envelope.model_dump_json()})
        await r.aclose()
        return str(mid)
    except Exception as e:
        import logging

        logging.getLogger("vigilant.events").warning("Redis publish failed (non-fatal): %s", e)
        return "skipped-redis-error"


def build_envelope(
    event_type: str,
    producer: str,
    payload: dict[str, Any],
    *,
    correlation_id: str | None = None,
    trace_id: str | None = None,
) -> EventEnvelope:
    return EventEnvelope(
        event_id=uuid.uuid4(),
        event_type=event_type,
        occurred_at=datetime.now(timezone.utc),
        correlation_id=correlation_id,
        trace_id=trace_id,
        producer=producer,
        payload=payload,
    )
