"""Network dashboard API alignment."""

import pytest
from httpx import ASGITransport, AsyncClient

from vigilant_platform.main import app


@pytest.mark.asyncio
async def test_network_summary_includes_dashboard_sections():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        login = await client.post(
            "/auth/login",
            json={"email": "admin@example.com", "password": "ChangeMe!Vigilant1"},
        )
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        providers = await client.get("/providers", headers=headers)
        assert providers.status_code == 200
        items = providers.json().get("items") or providers.json()
        if isinstance(items, dict):
            items = items.get("items") or []
        assert items, "seeded providers required"
        pid = items[0]["id"]

        summary = await client.get(f"/analytics/network/summary/{pid}", headers=headers)
        assert summary.status_code == 200
        data = summary.json()

        assert "in_network_pct" in data
        assert "peer_comparison" in data
        assert "steerage" in data
        assert "trends" in data
        assert "operational" in data
        assert "recommendations" in data
        assert "network_performance_index" in data

        interventions = await client.post(
            f"/analytics/network/interventions/{pid}",
            headers=headers,
            json={"window_days": 90},
        )
        assert interventions.status_code == 200
        body = interventions.json()
        assert "executive_summary" in body
        assert "intervention_levers" in body
        assert isinstance(body["intervention_levers"], list)
