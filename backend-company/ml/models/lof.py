from __future__ import annotations

import numpy as np

from sklearn.neighbors import LocalOutlierFactor


DEFAULT_N_NEIGHBORS = 20


def calculate_lof_scores(
    X: np.ndarray,
) -> np.ndarray:
    """
    Calculate Local Outlier Factor anomaly scores
    for every transaction.

    LOF compares each transaction with its local
    neighbourhood in the feature space.

    Higher returned score = more unusual transaction.

    The model does not use fraud labels or hard-coded
    banking anomaly rules.
    """

    X = np.asarray(
        X,
        dtype=np.float64,
    )

    if X.ndim != 2:
        raise ValueError(
            "Expected a 2-dimensional feature matrix."
        )

    n_samples = X.shape[0]

    if n_samples < 3:
        raise ValueError(
            "At least three transactions are required for LOF."
        )

    if X.shape[1] < 1:
        raise ValueError(
            "At least one feature is required."
        )

    if not np.isfinite(X).all():
        raise ValueError(
            "Feature matrix contains NaN or infinite values."
        )

    # LOF requires n_neighbors to be smaller
    # than the number of available transactions.
    n_neighbors = min(
        DEFAULT_N_NEIGHBORS,
        n_samples - 1,
    )

    model = LocalOutlierFactor(
        n_neighbors=n_neighbors,
        contamination="auto",
        metric="minkowski",
        p=2,
        n_jobs=-1,
    )

    model.fit_predict(X)

    # sklearn stores LOF values in negative_outlier_factor_:
    #
    # values closer to -1 = more normal
    # more negative values = more unusual
    #
    # We invert the sign so the whole project follows:
    #
    # higher score = more unusual
    anomaly_scores = -model.negative_outlier_factor_

    return anomaly_scores