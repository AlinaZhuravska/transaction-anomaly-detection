from __future__ import annotations

import numpy as np

from sklearn.decomposition import PCA


EXPLAINED_VARIANCE_TARGET = 0.95


def calculate_pca_scores(
    X: np.ndarray,
) -> np.ndarray:
    """
    Calculate anomaly scores using PCA reconstruction error.

    PCA learns the main structure of the transaction data.

    Each transaction is compressed into a lower-dimensional
    representation and then reconstructed.

    Transactions that cannot be reconstructed well receive
    a higher anomaly score.

    Higher returned score = more unusual transaction.
    """

    X = np.asarray(
        X,
        dtype=np.float64,
    )

    if X.ndim != 2:
        raise ValueError(
            "Expected a 2-dimensional feature matrix."
        )

    n_samples, n_features = X.shape

    if n_samples < 2:
        raise ValueError(
            "At least two transactions are required."
        )

    if n_features < 2:
        raise ValueError(
            "At least two features are required for PCA."
        )

    if not np.isfinite(X).all():
        raise ValueError(
            "Feature matrix contains NaN or infinite values."
        )

    model = PCA(
        n_components=EXPLAINED_VARIANCE_TARGET,
        svd_solver="full",
    )

    transformed = model.fit_transform(X)

    reconstructed = model.inverse_transform(
        transformed
    )

    # Reconstruction error for every transaction.
    #
    # A transaction that fits the learned data structure
    # well will have a small error.
    #
    # A transaction that does not fit the common structure
    # will have a larger error.
    reconstruction_error = np.mean(
        (X - reconstructed) ** 2,
        axis=1,
    )

    return reconstruction_error