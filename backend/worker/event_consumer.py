"""Async Redis Streams consumer — feature refresh / investigation triggers."""

from __future__ import annotations

import asyncio
import json
import logging

import redis.asyncio as redis

from vigilant_platform.config import get_settings

logger = logging.getLogger("vigilant.worker")


async def consume_loop(stream: str = "claims", group: str | None = None):
    settings = get_settings()
    group = group or settings.consumer_group
    r = redis.from_url(settings.redis_url, decode_responses=True)
    name = f"{settings.event_stream_prefix}:{stream}"
    try:
        await r.xgroup_create(name, group, id="0", mkstream=True)
    except Exception:
        pass
    logger.info("Listening on %s group=%s", name, group)
    while True:
        try:
            resp = await r.xreadgroup(group, "worker-1", {name: ">"}, count=5, block=5000)
            if not resp:
                continue
            for _sname, messages in resp:
                for msg_id, data in messages:
                    body = data.get("body")
                    if body:
                        payload = json.loads(body)
                        logger.info("event %s type=%s", msg_id, payload.get("event_type"))
                    await r.xack(name, group, msg_id)
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.exception("consumer error: %s", e)
            await asyncio.sleep(1)
    await r.aclose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(consume_loop())
