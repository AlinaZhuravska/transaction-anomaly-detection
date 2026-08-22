import math

import pytest
from fastapi.testclient import TestClient

from app.main import app


ALLOWED_EVENT_TYPES = {
    "missing_income",
    "expense_increase",
    "liquidity_risk",
    "duplicate_charge",
    "amount_anomaly",
}

ALLOWED_PRIORITIES = {
    "high",
    "medium",
    "low",
}


def assert_valid_forecast(
    forecast: list[dict],
    expected_length: int,
) -> None:
    assert len(forecast) == expected_length

    for point in forecast:
        assert set(("date", "p10", "p50", "p90")) <= point.keys()

        assert math.isfinite(point["p10"])
        assert math.isfinite(point["p50"])
        assert math.isfinite(point["p90"])

        assert point["p10"] <= point["p50"] <= point["p90"]


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["version"]


def test_analysis_without_balance_uses_net_cashflow_estimate() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/analysis",
            json={
                "as_of_date": "2025-12-29",
                "horizon_days": 30,
                "account_scope": "all",
            },
        )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["company"] == "Jeanine"
    assert data["account_scope"] == "all"

    assert data["balance_source"] == "estimated_from_net_cashflow"

    assert data["available_balance"] == pytest.approx(
        data["net_cashflow"],
        abs=0.01,
    )

    assert data["liquidity_buffer"] >= 0
    assert data["horizon_days"] == 30

    assert_valid_forecast(
        data["forecast"],
        expected_length=30,
    )


def test_analysis_accepts_user_balance_and_returns_real_data() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/analysis",
            json={
                "as_of_date": "2025-12-29",
                "horizon_days": 90,
                "account_scope": "all",
                "current_balance": 12_345,
            },
        )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["company"] == "Jeanine"
    assert data["account_scope"] == "all"

    assert data["available_balance"] == pytest.approx(
        12_345,
        abs=0.01,
    )

    assert data["balance_source"] == "user_input"
    assert isinstance(data["net_cashflow"], (int, float))
    assert data["liquidity_buffer"] >= 0
    assert data["horizon_days"] == 90

    source = data["source"]

    assert source["rows"] > 0

    assert {
        "jeanine_2025_Account1_2025.csv",
        "jeanine_2025_Account3_2025.csv",
    } <= set(source["files"])

    assert {
        "Account1",
        "Account3",
    } <= set(source["accounts"])

    model = data["forecast_model"]

    assert model["name"]
    assert model["version"]
    assert model["simulations"] > 0
    assert model["training_rows"] > 0
    assert model["history_days"] > 0
    assert isinstance(model["random_seed"], int)

    forecast = data["forecast"]

    assert_valid_forecast(
        forecast,
        expected_length=90,
    )

    minimum_p10 = min(
        point["p10"]
        for point in forecast
    )

    assert data["minimum_p10_balance"] == pytest.approx(
        minimum_p10,
        abs=0.01,
    )

    if data["available_balance"] < data["liquidity_buffer"]:
        expected_shortfall = data["as_of_date"]
    else:
        expected_shortfall = next(
            (
                point["date"]
                for point in forecast
                if point["p10"] < data["liquidity_buffer"]
            ),
            None,
        )

    assert data["earliest_shortfall"] == expected_shortfall

    decisions = data["decisions"]

    assert isinstance(decisions, list)
    assert len(decisions) <= 3

    assert [
        card["rank"]
        for card in decisions
    ] == list(
        range(1, len(decisions) + 1)
    )

    assert len(
        {
            card["id"]
            for card in decisions
        }
    ) == len(decisions)

    for card in decisions:
        assert card["event_type"] in ALLOWED_EVENT_TYPES
        assert card["priority"] in ALLOWED_PRIORITIES

        assert card["status"]
        assert card["title"]
        assert card["risk"]
        assert card["impact"]
        assert card["cause"]
        assert card["confidence_reason"]
        assert card["evidence_summary"]
        assert card["options"]

        assert 0 <= card["confidence"] <= 100
        assert isinstance(card["evidence"], list)


def test_what_if_scenario_returns_comparison() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/scenarios/simulate",
            json={
                "as_of_date": "2025-12-29",
                "horizon_days": 30,
                "account_scope": "all",
                "current_balance": 12_345,
                "liquidity_buffer": 9_200,
                "income_counterparty": "Employer AG",
                "payment_delay_days": 7,
                "payment_amount": 8_464,
            },
        )

    assert response.status_code == 200, response.text

    data = response.json()

    original = data["original_forecast"]
    changed = data["scenario_forecast"]

    assert_valid_forecast(
        original,
        expected_length=30,
    )

    assert_valid_forecast(
        changed,
        expected_length=30,
    )

    assert any(
        before["p50"] != after["p50"]
        for before, after in zip(original, changed)
    )

    original_minimum = min(
        point["p10"]
        for point in original
    )

    scenario_minimum = min(
        point["p10"]
        for point in changed
    )

    assert data["original_minimum_balance"] == pytest.approx(
        original_minimum,
        abs=0.01,
    )

    assert data["scenario_minimum_balance"] == pytest.approx(
        scenario_minimum,
        abs=0.01,
    )

    assert data["liquidity_buffer"] == pytest.approx(
        9_200,
        abs=0.01,
    )

    assert isinstance(data["buffer_protected"], bool)
    assert isinstance(data["scenario_events"], list)

    assert data["decision_status"] in {
        "Risiko reduziert",
        "Hohe Priorität",
    }

    assert data["summary"]
    assert "Employer AG" in data["summary"]

# PYTHONPATH=backend backend/.venv/bin/python -m pytest backend/tests/test_api.py -q
