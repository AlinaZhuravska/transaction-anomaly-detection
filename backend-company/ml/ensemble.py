from __future__ import annotations

import numpy as np
import pandas as pd


# Used only to describe model agreement.
#
# 0.90 means:
# "This transaction belongs to approximately
# the top 10% most unusual transactions according
# to this individual model."
#
# This is NOT a fraud threshold.
AGREEMENT_PERCENTILE = 0.90


def _validate_scores(
    scores: np.ndarray,
    name: str,
) -> np.ndarray:
    """
    Validate and normalize the input score array format.
    """

    scores = np.asarray(
        scores,
        dtype=np.float64,
    )

    if scores.ndim != 1:
        raise ValueError(
            f"{name} scores must be a 1-dimensional array."
        )

    if len(scores) == 0:
        raise ValueError(
            f"{name} scores cannot be empty."
        )

    if not np.isfinite(scores).all():
        raise ValueError(
            f"{name} scores contain NaN or infinite values."
        )

    return scores


def percentile_rank(
    scores: np.ndarray,
) -> np.ndarray:
    """
    Convert raw model scores into percentile rankings.

    Raw scores from Isolation Forest, LOF and PCA
    cannot be compared directly because each model
    uses a different numerical scale.

    Percentile ranking converts all of them to 0..1.

    Higher value = more unusual relative to this dataset.
    """

    scores = np.asarray(
        scores,
        dtype=np.float64,
    )

    ranked = (
        pd.Series(scores)
        .rank(
            method="average",
            pct=True,
        )
        .to_numpy(
            dtype=np.float64
        )
    )

    return ranked


def combine_anomaly_scores(
    isolation_raw: np.ndarray,
    lof_raw: np.ndarray,
    pca_raw: np.ndarray,
) -> pd.DataFrame:
    """
    Combine the three independent anomaly detectors.

    Returns normalized individual model scores,
    consensus score, model agreement and anomaly rank.
    """

    isolation_raw = _validate_scores(
        isolation_raw,
        "Isolation Forest",
    )

    lof_raw = _validate_scores(
        lof_raw,
        "LOF",
    )

    pca_raw = _validate_scores(
        pca_raw,
        "PCA",
    )

    lengths = {
        len(isolation_raw),
        len(lof_raw),
        len(pca_raw),
    }

    if len(lengths) != 1:
        raise ValueError(
            "All model score arrays must have "
            "the same number of transactions."
        )

    isolation_score = percentile_rank(
        isolation_raw
    )

    lof_score = percentile_rank(
        lof_raw
    )

    pca_score = percentile_rank(
        pca_raw
    )

    # Equal weighting for the hackathon MVP.
    #
    # We do not manually decide that one algorithm
    # is more trustworthy than another.
    model_scores = np.column_stack(
    [
        isolation_score,
        lof_score,
        pca_score,
    ]
    )

    consensus_score = np.median(
    model_scores,
    axis=1,
    )

    # Count how many models independently place
    # this transaction among their most unusual results.
    model_agreement = (
        (
            isolation_score
            >= AGREEMENT_PERCENTILE
        ).astype(int)
        +
        (
            lof_score
            >= AGREEMENT_PERCENTILE
        ).astype(int)
        +
        (
            pca_score
            >= AGREEMENT_PERCENTILE
        ).astype(int)
    )

    result = pd.DataFrame(
        {
            "isolation_score": isolation_score,
            "lof_score": lof_score,
            "pca_score": pca_score,
            "consensus_anomaly_score": consensus_score,
            "model_agreement": model_agreement,
        }
    )

    # Rank 1 = most unusual transaction
    # according to the combined three-model score.
    result["anomaly_rank"] = (
        result[
            "consensus_anomaly_score"
        ]
        .rank(
            method="dense",
            ascending=False,
        )
        .astype(int)
    )

    return result