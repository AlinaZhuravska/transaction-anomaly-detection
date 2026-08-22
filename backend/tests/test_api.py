from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_dashboard_returns_maximum_three_evidence_based_cards() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/analysis",
            json={
                "as_of_date": "2026-08-21",
                "horizon_days": 90,
                "current_balance": 46_800,
                "liquidity_buffer": 15_000,
            },
        )

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["company"] == "Alpenblick Design GmbH"
    assert 1 <= len(data["decisions"]) <= 3
    assert data["decisions"][0]["event_type"] == "missing_income"
    assert data["decisions"][0]["confidence"] == 91
    assert data["decisions"][0]["evidence"]
    assert len(data["forecast"]) == 90
    assert data["earliest_shortfall"] == "2026-09-03"
    assert data["minimum_p10_balance"] == 6_400


def test_what_if_scenario_returns_comparison() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/scenarios/simulate",
            json={
                "as_of_date": "2026-08-21",
                "horizon_days": 30,
                "current_balance": 46_800,
                "liquidity_buffer": 15_000,
                "income_counterparty": "Bergmann AG",
                "payment_delay_days": 7,
                "payment_amount": 28_400,
            },
        )

    assert response.status_code == 200, response.text
    data = response.json()
    assert len(data["original_forecast"]) == 30
    assert len(data["scenario_forecast"]) == 30
    assert "Bergmann AG" in data["summary"]
