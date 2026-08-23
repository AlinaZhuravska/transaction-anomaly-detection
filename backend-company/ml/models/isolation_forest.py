from __future__ import annotations

import numpy as np

from sklearn.ensemble import IsolationForest


RANDOM_STATE = 42
N_ESTIMATORS = 300


def calculate_isolation_scores(
    X: np.ndarray,
) -> np.ndarray:
    """
    Train Isolation Forest and calculate a raw anomaly score
    for every transaction.

    Higher returned score = more unusual transaction.

    The model does not receive fraud labels and does not use
    a manually defined percentage of anomalous transactions.
    """

    X = np.asarray(
        X,
        dtype=np.float64,
    )

    if X.ndim != 2:
        raise ValueError(
            "Expected a 2-dimensional feature matrix."
        )

    if X.shape[0] < 2:
        raise ValueError(
            "At least two transactions are required."
        )

    if X.shape[1] < 1:
        raise ValueError(
            "At least one feature is required."
        )

    if not np.isfinite(X).all():
        raise ValueError(
            "Feature matrix contains NaN or infinite values."
        )

    model = IsolationForest(
        n_estimators=N_ESTIMATORS,
        contamination="auto",
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )

    model.fit(X)

    # sklearn's score_samples() uses:
    #
    # higher score = more normal
    #
    # We invert the sign so our project consistently uses:
    #
    # higher score = more unusual
    anomaly_scores = -model.score_samples(
        X
    )

    return anomaly_scores