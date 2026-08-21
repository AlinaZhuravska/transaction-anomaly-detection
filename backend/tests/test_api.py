from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_dashboard_contains_three_decisions() -> None:
    response = client.get("/api/v1/dashboard")
    body = response.json()

    assert response.status_code == 200
    assert body["company"] == "Alpenblick Design GmbH"
    assert len(body["decisions"]) == 3
    assert body["earliest_shortfall"] == "2026-09-03"


def test_scenario_recalculates_forecast() -> None:
    response = client.post(
        "/api/v1/scenarios/simulate",
        json={
            "payment_delay_days": 7,
            "payment_amount": 28400,
            "postpone_payment": "none",
            "postpone_days": 14,
        },
    )

    body = response.json()

    assert response.status_code == 200
    assert body["new_minimum_balance"] > body["original_minimum_balance"]
    assert body["buffer_protected"] is True
    assert body["decision_status"] == "Risiko reduziert"
