"""Dashboard summary KPI alignment with action queue."""

import pytest
from httpx import ASGITransport, AsyncClient

from vigilant_platform.main import app


@pytest.mark.asyncio
async def test_dashboard_summary_counts_match_queue_scope():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        login = await client.post(
            "/auth/login",
            json={"email": "admin@example.com", "password": "ChangeMe!Vigilant1"},
        )
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        summary = await client.get("/dashboard/summary", headers=headers)
        queue = await client.get("/dashboard/action-queue", headers=headers)
        assert summary.status_code == 200
        assert queue.status_code == 200

        summary_data = summary.json()
        queue_items = queue.json().get("items") or []
        pending = summary_data["pending_recommendations"]

        assert pending >= len(queue_items)
        if queue_items:
            assert pending > 0
        assert summary_data["open_investigations"] >= 0
        assert isinstance(summary_data["recent_anomalies"], list)
