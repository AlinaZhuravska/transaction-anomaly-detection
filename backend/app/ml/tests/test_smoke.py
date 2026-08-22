import numpy as np
import pandas as pd

from ml import detect_anomalies
from ml.preprocessing import prepare_features
from ml.explanations import (
    build_anomaly_description,
    build_anomaly_reasons,
)


def create_test_transactions() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "name": [
                "Shop A 1",
                "Shop A 2",
                "Shop A 3",
                "Shop B",
                "Shop C",
                "Large unusual payment",
            ],
            "type": [
                "expense",
                "expense",
                "expense",
                "expense",
                "expense",
                "expense",
            ],
            "source_id": [
                "Account1",
                "Account1",
                "Account1",
                "Account1",
                "Account1",
                "Account1",
            ],
            "source_label": [
                "Main Account",
                "Main Account",
                "Main Account",
                "Main Account",
                "Main Account",
                "Main Account",
            ],
            "target_id": [
                "ShopA",
                "ShopA",
                "ShopA",
                "ShopB",
                "ShopC",
                "ShopZ",
            ],
            "target_label": [
                "Shop A",
                "Shop A",
                "Shop A",
                "Shop B",
                "Shop C",
                "Shop Z",
            ],
            "transaction_date": [
                "2025-01-01",
                "2025-01-02",
                "2025-01-03",
                "2025-01-04",
                "2025-01-05",
                "2025-01-06",
            ],
            "amount": [
                50.0,
                55.0,
                48.0,
                60.0,
                45.0,
                5000.0,
            ],
            "currency": [
                "CHF",
                "CHF",
                "CHF",
                "CHF",
                "CHF",
                "CHF",
            ],
        }
    )


def test_prepare_features_returns_expected_shape():
    df = create_test_transactions()

    X, _, feature_names, model_df = prepare_features(df)

    assert X.shape[0] == len(df)

    assert X.shape[1] == 13

    assert len(feature_names) == 13

    assert len(model_df) == len(df)

    assert np.isfinite(X).all()


def test_detect_anomalies_returns_all_transactions():
    df = create_test_transactions()

    result = detect_anomalies(df)

    assert len(result) == len(df)


def test_detect_anomalies_adds_expected_columns():
    df = create_test_transactions()

    result = detect_anomalies(df)

    expected_columns = {
        "isolation_score",
        "lof_score",
        "pca_score",
        "consensus_anomaly_score",
        "model_agreement",
        "anomaly_rank",
        "is_anomaly",
        "anomaly_reasons",
       "anomaly_description",
    }

    assert expected_columns.issubset(
        result.columns
    )


def test_consensus_scores_are_between_zero_and_one():
    df = create_test_transactions()

    result = detect_anomalies(df)

    assert (
        result["consensus_anomaly_score"]
        .between(0, 1)
        .all()
    )


def test_model_agreement_is_valid():
    df = create_test_transactions()

    result = detect_anomalies(df)

    assert (
        result["model_agreement"]
        .between(0, 3)
        .all()
    )


def test_results_are_sorted_by_anomaly_score():
    df = create_test_transactions()

    result = detect_anomalies(df)

    scores = (
        result["consensus_anomaly_score"]
        .to_numpy()
    )

    assert np.all(
        scores[:-1] >= scores[1:]
    )


def test_anomaly_rank_starts_at_one():
    df = create_test_transactions()

    result = detect_anomalies(df)

    assert (
        result["anomaly_rank"].min()
        == 1
    )

def test_anomaly_explanation_is_created():
    row = pd.Series(
        {
            "type": "expense",
            "isolation_score": 0.99,
            "lof_score": 0.97,
            "pca_score": 0.20,
            "consensus_anomaly_score": 0.97,
            "model_agreement": 2,
        }
    )

    feature_row = pd.Series(
        {
            "counterparty": "Test Shop",
            "amount_vs_counterparty_typical": 2.0,
            "amount_vs_type_typical": 1.5,
            "same_counterparty_same_day": 3.0,
            "transactions_same_day": 5.0,
            "counterparty_interval_regularity": 0.1,
        }
    )

    reason_row = pd.Series(
        {
            "amount_vs_counterparty": 0.99,
            "amount_vs_type": 0.95,
            "same_counterparty_same_day": 0.98,
            "transactions_same_day": 0.80,
            "counterparty_rarity": 0.40,
            "interval_irregularity": 0.30,
        }
    )

    reasons = build_anomaly_reasons(
        row=row,
        feature_row=feature_row,
        reason_row=reason_row,
    )

    description = build_anomaly_description(
        row=row,
        reasons=reasons,
    )

    assert isinstance(reasons, list)
    assert len(reasons) >= 1

    assert isinstance(description, str)
    assert description

    assert "Test Shop" in description
    assert "2 of 3" in description
    assert "does not mean fraud" in description