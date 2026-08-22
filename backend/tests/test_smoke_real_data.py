from app.services.loader import reload_store
from app.main import app
from app.config import get_settings
from fastapi.testclient import TestClient
import pytest
import math
from datetime import date, timedelta


"""Smoke-Tests für die wichtigsten Funktionen mit den Jeanine-CSV-Dateien."""


pytestmark = pytest.mark.smoke

EXPECTED_DATA_FILES = {
    "jeanine_2025_Account1_2025.csv",
    "jeanine_2025_Account3_2025.csv",
}


@pytest.fixture(scope="module")
def client() -> TestClient:
    reload_store(get_settings())
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def dashboard(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/analysis",
        json={
            "horizon_days": 90,
            "current_balance": 46_800,
            "liquidity_buffer": 15_000,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_real_csv_files_are_loaded(dashboard: dict) -> None:
    """Die API muss beide echten Demo-Dateien und keine leeren Daten laden."""
    source = dashboard["source"]

    assert EXPECTED_DATA_FILES.issubset(set(source["files"]))
    assert source["rows"] > 0
    assert source["accounts"]
    assert source["date_from"] <= source["date_to"]


def test_dashboard_returns_balance_buffer_and_horizon(dashboard: dict) -> None:
    """Guthaben, Puffer und Prognosezeitraum müssen korrekt zurückkommen."""
    assert dashboard["available_balance"] == 46_800
    assert dashboard["liquidity_buffer"] == 15_000
    assert dashboard["horizon_days"] == 90


def test_90_day_forecast_is_complete_and_consistent(dashboard: dict) -> None:
    """Der Chart braucht 90 tägliche und mathematisch gültige Prognosepunkte."""
    forecast = dashboard["forecast"]
    as_of_date = date.fromisoformat(dashboard["as_of_date"])

    assert len(forecast) == 90
    assert date.fromisoformat(
        forecast[0]["date"]) == as_of_date + timedelta(days=1)
    assert date.fromisoformat(
        forecast[-1]["date"]) == as_of_date + timedelta(days=90)

    for index, point in enumerate(forecast, start=1):
        assert date.fromisoformat(
            point["date"]) == as_of_date + timedelta(days=index)
        assert all(math.isfinite(point[key]) for key in ("p10", "p50", "p90"))
        assert point["p10"] <= point["p50"] <= point["p90"]


def test_possible_shortfall_matches_forecast(dashboard: dict) -> None:
    """Der mögliche Engpass muss der erste Tag unter dem Puffer sein."""
    forecast = dashboard["forecast"]
    buffer = dashboard["liquidity_buffer"]
    calculated = next(
        (point["date"] for point in forecast if point["p10"] < buffer),
        None,
    )

    assert dashboard["earliest_shortfall"] == calculated


def test_decision_radar_returns_prioritized_cards(dashboard: dict) -> None:
    """Der Radar darf höchstens drei verständliche und priorisierte Hinweise liefern."""
    decisions = dashboard["decisions"]

    assert isinstance(decisions, list)
    assert len(decisions) <= 3
    assert [card["rank"] for card in decisions] == list(
        range(1, len(decisions) + 1)
    )

    for card in decisions:
        assert card["title"]
        assert card["risk"]
        assert card["impact"]
        assert card["cause"]
        assert 0 <= card["confidence"] <= 100
        assert card["confidence_reason"]
        assert card["evidence_summary"]
        assert card["options"]


def test_what_if_scenario_recalculates_forecast(
    client: TestClient,
    dashboard: dict,
) -> None:
    """Ein geänderter Zahlungseingang muss eine neue Prognose erzeugen."""
    income_event = next(
        (
            event
            for event in dashboard["forecast_events"]
            if event["direction"] == "income"
        ),
        None,
    )
    assert income_event is not None, (
        "Für den Was-wäre-wenn-Test wurde kein wiederkehrender "
        "Zahlungseingang erkannt."
    )

    response = client.post(
        "/api/v1/scenarios/simulate",
        json={
            "as_of_date": dashboard["as_of_date"],
            "horizon_days": 90,
            "current_balance": 46_800,
            "liquidity_buffer": 15_000,
            "income_counterparty": income_event["counterparty"],
            "payment_delay_days": 7,
            "payment_amount": abs(income_event["amount"]) + 1_000,
        },
    )

    assert response.status_code == 200, response.text
    result = response.json()
    assert len(result["original_forecast"]) == 90
    assert len(result["scenario_forecast"]) == 90
    assert result["summary"]
    assert isinstance(result["buffer_protected"], bool)
    assert result["decision_status"] in {"Risiko reduziert", "Hohe Priorität"}
    assert any(
        original["p50"] != changed["p50"]
        for original, changed in zip(
            result["original_forecast"],
            result["scenario_forecast"],
        )
    )
