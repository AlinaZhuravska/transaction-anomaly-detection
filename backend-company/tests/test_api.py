from hashlib import sha256
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.services.analysis import DEFAULT_DATASET


client = TestClient(app)


def test_health_reports_model_snapshot() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "modelVersion": "feature-ml@436c20c",
        "featureSetVersion": "behavioral-12-v1",
    }


def test_default_analysis_uses_nivo_company_directory() -> None:
    response = client.get("/api/anomalies/default")

    assert response.status_code == 200
    body = response.json()
    assert body["company"] == {
        "name": "Nivo AG",
        "bankAdministrator": "Jeanine Keller",
        "affectedUser": "Jane Doe",
        "account": "Account3 · KK-Konto",
    }
    assert body["dataset"]["rows"] == 261
    assert body["dataset"]["columns"] == 15
    assert body["analysis"]["mode"] == "snapshot"
    assert body["alert"]["rank"] == 1
    assert body["evidence"]["matchingTransactions"] == 4
    assert body["evidence"]["rankingWindowDays"] == 30
    assert body["evidence"]["rankingPopulation"] == 33
    assert len(body["evidence"]["rankingEntries"]) == 10
    assert body["evidence"]["rankingEntries"][0] == {
        "transactionId": body["alert"]["transactionId"],
        "name": "Swiss Intl. Airlines 2025-09-18",
        "score": body["alert"]["consensus"],
        "date": "18 Sep 2025",
        "amount": 1766.5,
        "currency": "CHF",
        "selected": True,
    }
    assert body["evidence"]["locationAvailable"] is False
    assert body["alertWindow"] == {
        "days": 30,
        "startDate": "20 Aug 2025",
        "endDate": "18 Sep 2025",
        "totalTransactions": 33,
        "anomalyTransactions": 9,
        "anomalies": body["alertWindow"]["anomalies"],
    }
    assert len(body["alertWindow"]["anomalies"]) == 9
    assert body["alertWindow"]["anomalies"][0]["occurrences"] == 1
    assert body["users"][0]["name"] == "Jane Doe"

    serialized = response.text.lower()
    assert "account1" not in serialized
    assert "miriam" not in serialized


def test_account3_snapshot_is_unchanged() -> None:
    digest = sha256(Path(DEFAULT_DATASET).read_bytes()).hexdigest()

    assert digest == "e8f9085654639a3bc87484cc968e7fea2060743a43e68ea77e3923bbc266d8c8"


def test_upload_runs_live_analysis_for_account3() -> None:
    with Path(DEFAULT_DATASET).open("rb") as dataset:
        response = client.post(
            "/api/anomalies/upload",
            files={"file": ("Account3.csv", dataset, "text/csv")},
        )

    assert response.status_code == 200
    body = response.json()
    assert body["analysis"]["mode"] == "live"
    assert body["dataset"]["fileName"] == "Account3.csv"
    assert body["company"]["affectedUser"] == "Jane Doe"


def test_model_data_returns_every_source_and_model_field() -> None:
    response = client.get("/api/model-data/default")

    assert response.status_code == 200
    body = response.json()
    assert body["total_transactions"] == 261
    assert body["models"] == [
        "Isolation Forest",
        "Local Outlier Factor",
        "PCA reconstruction",
    ]
    assert len(body["transactions"]) == 261
    top = body["transactions"][0]
    assert top["name"] == "Swiss Intl. Airlines 2025-09-18"
    assert top["anomaly_rank"] == 1
    assert top["is_anomaly"] is True
    assert top["model_agreement"] >= 2
    assert top["anomaly_reasons"]
    assert {
        "source_id",
        "source_label",
        "target_id",
        "target_label",
        "transaction_date",
        "value_date",
        "amount",
        "currency",
        "status",
        "exchange_rate",
        "base_amount",
        "base_currency",
        "isolation_score",
        "lof_score",
        "pca_score",
        "consensus_anomaly_score",
    }.issubset(top)


def test_upload_rejects_non_company_account() -> None:
    content = (
        "name,type,source_id,source_label,target_id,target_label,transaction_date,amount\n"
        "A,expense,Other,Other account,ShopA,Shop A,2025-01-01,10\n"
        "B,expense,Other,Other account,ShopB,Shop B,2025-01-02,20\n"
        "C,expense,Other,Other account,ShopC,Shop C,2025-01-03,30\n"
    )

    response = client.post(
        "/api/anomalies/upload",
        files={"file": ("other.csv", content, "text/csv")},
    )

    assert response.status_code == 422
    assert response.json()["detail"] == (
        "This isolated company application accepts Account3 data only."
    )
