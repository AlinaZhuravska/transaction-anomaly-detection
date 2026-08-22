from fastapi.testclient import TestClient
import pytest

from app.main import app


BASE_TRANSACTION = {
    "transactionId": "apple-store",
    "accountId": "everyday",
    "amountMinor": 148000,
    "currency": "CHF",
    "merchantName": "Apple Store",
    "category": "Electronics",
    "bookedAt": "2026-08-22T14:32:00+02:00",
    "location": {
        "city": "Zürich",
        "countryCode": "CH",
        "channel": "physical",
    },
    "context": {
        "typicalAmountMinor": 24300,
        "verifiedMerchantCount": 3,
        "locationDistanceKm": 0,
        "usualLocationRadiusKm": 8,
    },
}


@pytest.mark.parametrize(
    ("payload", "score", "level", "unusual_factor"),
    [
        (BASE_TRANSACTION, 87, "high", "amount"),
        (
            {
                **BASE_TRANSACTION,
                "transactionId": "uber",
                "amountMinor": 5840,
                "merchantName": "Uber",
                "category": "Transport",
                "bookedAt": "2026-08-22T11:05:00+02:00",
                "location": {**BASE_TRANSACTION["location"], "city": "Winterthur"},
                "context": {
                    "typicalAmountMinor": 5210,
                    "verifiedMerchantCount": 18,
                    "locationDistanceKm": 28,
                    "usualLocationRadiusKm": 8,
                },
            },
            62,
            "unusual",
            "location",
        ),
        (
            {
                **BASE_TRANSACTION,
                "transactionId": "spotify",
                "amountMinor": 990,
                "merchantName": "Spotify",
                "category": "Subscriptions",
                "bookedAt": "2026-08-21T08:15:00+02:00",
                "location": {"channel": "online"},
                "context": {
                    "previousRecurringAmountMinor": 790,
                    "verifiedMerchantCount": 12,
                },
            },
            51,
            "unusual",
            "amount",
        ),
    ],
)
def test_predict_returns_explainable_anomaly(
    payload: dict[str, object],
    score: int,
    level: str,
    unusual_factor: str,
) -> None:
    with TestClient(app) as client:
        response = client.post("/predict", json=payload)

    assert response.status_code == 200, response.text
    prediction = response.json()
    assert prediction["transactionId"] == payload["transactionId"]
    assert prediction["score"] == score
    assert prediction["level"] == level
    assert prediction["modelVersion"] == "baseline-anomaly-v1"
    assert len(prediction["factors"]) == 4
    assert next(factor for factor in prediction["factors"] if factor["type"] == unusual_factor)["unusual"]


def test_predict_validates_transaction_payload() -> None:
    with TestClient(app) as client:
        response = client.post("/predict", json={"transactionId": "missing-fields"})

    assert response.status_code == 422
