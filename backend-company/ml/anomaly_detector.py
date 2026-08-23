from __future__ import annotations

import pandas as pd

from ml.preprocessing import prepare_features
from ml.models.isolation_forest import calculate_isolation_scores
from ml.models.lof import calculate_lof_scores
from ml.models.pca import calculate_pca_scores
from ml.ensemble import combine_anomaly_scores


def detect_anomalies(
    df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Run the complete multi-model anomaly detection pipeline.

    Pipeline:
        raw transactions
        -> preprocessing
        -> Isolation Forest
        -> Local Outlier Factor
        -> PCA reconstruction
        -> score normalization
        -> multi-model consensus
        -> anomaly ranking
        -> model agreement

    The function does not use fraud labels or hard-coded
    banking anomaly rules.

    Parameters
    ----------
    df:
        Raw transaction DataFrame.

    Returns
    -------
    pd.DataFrame
        Original transaction data enriched with:

        - isolation_score
        - lof_score
        - pca_score
        - consensus_anomaly_score
        - model_agreement
        - anomaly_rank
    """

    if not isinstance(df, pd.DataFrame):
        raise TypeError(
            "Input must be a pandas DataFrame."
        )

    if df.empty:
        raise ValueError(
            "Transaction DataFrame cannot be empty."
        )

    # Convert raw banking transactions into the
    # 12 behavioural numerical features.
    X, _, _, _ = prepare_features(df)

    # Run the three independent anomaly detectors.
    isolation_raw = calculate_isolation_scores(X)

    lof_raw = calculate_lof_scores(X)

    pca_raw = calculate_pca_scores(X)

    # Normalize and combine all three model outputs.
    scores = combine_anomaly_scores(
        isolation_raw=isolation_raw,
        lof_raw=lof_raw,
        pca_raw=pca_raw,
    )

    # Preserve the original transaction data.
    result = df.reset_index(
        drop=True
    ).copy()

    # Add ML results to every transaction.
    result = pd.concat(
        [
            result,
            scores.reset_index(drop=True),
        ],
        axis=1,
    )

    # Return most unusual transactions first.
    result = result.sort_values(
        by=[
            "consensus_anomaly_score",
            "model_agreement",
        ],
        ascending=[
            False,
            False,
        ],
    )

    return result.reset_index(
        drop=True
    )