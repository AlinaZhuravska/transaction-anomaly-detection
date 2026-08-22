from __future__ import annotations

from pathlib import Path
from typing import Union

import numpy as np
import pandas as pd

from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import RobustScaler


# Columns required from the input transaction dataset.
REQUIRED_COLUMNS = {
    "type",
    "source_id",
    "source_label",
    "target_id",
    "target_label",
    "transaction_date",
    "amount",
}


# Final numerical features passed to the anomaly detection models.
#
# No feature here directly says whether a transaction is anomalous.
# The models learn unusual combinations from the data themselves.
MODEL_FEATURES = [
    "log_amount",
    "amount_vs_counterparty_typical",
    "amount_vs_type_typical",
    "counterparty_frequency_log",
    "transactions_same_day",
    "same_counterparty_same_day",
    "counterparty_interval_regularity",
    "month_sin",
    "month_cos",
    "day_of_week_sin",
    "day_of_week_cos",
    "day_of_month_sin",
    "day_of_month_cos",
]


def load_transactions(
    file_path: Union[str, Path],
) -> pd.DataFrame:
    """
    Load transaction data from a CSV file.
    """

    return pd.read_csv(file_path)


def _validate_columns(
    df: pd.DataFrame,
) -> None:
    """
    Validate that all columns required by the ML pipeline exist.
    """

    missing = REQUIRED_COLUMNS.difference(df.columns)

    if missing:
        missing_text = ", ".join(sorted(missing))

        raise ValueError(
            f"Missing required columns: {missing_text}"
        )


def _infer_primary_account_id(
    df: pd.DataFrame,
):
    """
    Infer the main account being analysed.

    The account ID appearing most frequently on either side
    of the transactions is treated as the primary account.
    """

    account_ids = pd.concat(
        [
            df["source_id"],
            df["target_id"],
        ],
        ignore_index=True,
    ).dropna()

    counts = account_ids.value_counts()

    if counts.empty:
        raise ValueError(
            "Could not infer primary account ID."
        )

    return counts.index[0]


def _add_counterparty(
    df: pd.DataFrame,
    primary_account_id,
) -> pd.DataFrame:
    """
    Create a normalized counterparty column.

    Example:

        Account3 -> Apple
        counterparty = Apple

        Apple -> Account3
        counterparty = Apple

    This normalizes transaction direction without defining
    whether a counterparty is suspicious.
    """

    result = df.copy()

    source_is_primary = result["source_id"].eq(
        primary_account_id
    )

    result["counterparty"] = np.where(
        source_is_primary,
        result["target_label"],
        result["source_label"],
    )

    result["counterparty"] = (
        result["counterparty"]
        .fillna("UNKNOWN")
        .astype(str)
    )

    return result


def _add_calendar_features(
    df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Convert transaction_date into cyclical numerical features.

    Cyclical encoding preserves relationships such as:
    Sunday being close to Monday and December being close
    to January.
    """

    result = df.copy()

    transaction_date = pd.to_datetime(
        result["transaction_date"],
        errors="coerce",
    )

    if transaction_date.isna().any():
        bad_rows = (
            transaction_date[
                transaction_date.isna()
            ]
            .index
            .tolist()
        )

        raise ValueError(
            "Invalid transaction_date values "
            f"at rows: {bad_rows[:10]}"
        )

    # Used internally for daily behaviour features.
    result["_transaction_day"] = (
        transaction_date.dt.normalize()
    )

    month = transaction_date.dt.month
    day_of_week = transaction_date.dt.dayofweek
    day_of_month = transaction_date.dt.day

    result["month_sin"] = np.sin(
        2 * np.pi * (month - 1) / 12
    )

    result["month_cos"] = np.cos(
        2 * np.pi * (month - 1) / 12
    )

    result["day_of_week_sin"] = np.sin(
        2 * np.pi * day_of_week / 7
    )

    result["day_of_week_cos"] = np.cos(
        2 * np.pi * day_of_week / 7
    )

    result["day_of_month_sin"] = np.sin(
        2 * np.pi * (day_of_month - 1) / 31
    )

    result["day_of_month_cos"] = np.cos(
        2 * np.pi * (day_of_month - 1) / 31
    )

    return result


def _add_behavior_features(
    df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Create neutral behavioural features.

    These features describe behaviour but contain no
    hard-coded fraud or anomaly thresholds.
    """

    result = df.copy()
    epsilon = 1e-6

    # Convert amount to numeric form.
    #
    # We analyse transaction magnitude here.
    # Transaction direction/type is considered separately
    # when calculating the type-specific baseline.
    amount = pd.to_numeric(
        result["amount"],
        errors="coerce",
    ).abs()

    result["_abs_amount"] = amount

    # Compress large monetary values.
    #
    # Example:
    # 50 and 5000 remain different, but 5000 does not
    # numerically dominate every other feature.
    result["log_amount"] = np.log1p(
        amount
    )

    # Normalize transaction type for grouping.
    result["_transaction_type"] = (
        result["type"]
        .fillna("UNKNOWN")
        .astype(str)
    )

    # Median amount normally associated with this counterparty.
    counterparty_median = (
        result
        .groupby(
            "counterparty",
            dropna=False,
        )["_abs_amount"]
        .transform("median")
    )

    # Median amount for this transaction type
    # (expense / income / transfer).
    type_median = (
        result
        .groupby(
            "_transaction_type",
            dropna=False,
        )["_abs_amount"]
        .transform("median")
    )



    # Relative amount compared with this counterparty's
    # typical transaction magnitude.
    #
    # No threshold is used.
    result[
        "amount_vs_counterparty_typical"
    ] = np.log(
        (amount + epsilon)
        / (counterparty_median + epsilon)
    )

    # Relative amount compared with transactions
    # of the same type.
    result[
        "amount_vs_type_typical"
    ] = np.log(
        (amount + epsilon)
        / (type_median + epsilon)
    )

    # Number of historical occurrences of this counterparty.
    counterparty_count = (
        result
        .groupby(
            "counterparty",
            dropna=False,
        )["counterparty"]
        .transform("size")
        .astype(float)
    )

    # Log transformation prevents very common counterparties
    # from dominating the scale.
    result[
        "counterparty_frequency_log"
    ] = np.log1p(
        counterparty_count
    )

    # Total transaction activity on the same day.
    result[
        "transactions_same_day"
    ] = (
        result
        .groupby(
            "_transaction_day",
            dropna=False,
        )["_transaction_day"]
        .transform("size")
        .astype(float)
    )

        # Number of transactions with the same counterparty
    # on the same day.
    result[
        "same_counterparty_same_day"
    ] = (
        result
        .groupby(
            [
                "_transaction_day",
                "counterparty",
            ],
            dropna=False,
        )["counterparty"]
        .transform("size")
        .astype(float)
    )

    # ---------------------------------------------------------
    # Counterparty recurrence regularity
    # ---------------------------------------------------------

    chronological = result.sort_values(
        by=[
            "counterparty",
            "_transaction_day",
        ],
        kind="stable",
    ).copy()

    # Time between consecutive transactions
    # with the same counterparty.
    chronological["_interval_days"] = (
        chronological
        .groupby(
            "counterparty"
        )["_transaction_day"]
        .diff()
        .dt.days
        .astype(float)
    )

    # Typical interval for this counterparty.
    typical_interval = (
        chronological
        .groupby(
            "counterparty"
        )["_interval_days"]
        .transform("median")
    )

    # Difference between each interval
    # and the typical interval.
    interval_deviation = (
        chronological["_interval_days"]
        - typical_interval
    ).abs()

    # Typical variation of intervals.
    interval_variation = (
        interval_deviation
        .groupby(
            chronological["counterparty"]
        )
        .transform("median")
    )

    # Number of transactions with this counterparty.
    counterparty_occurrences = (
        chronological
        .groupby(
            "counterparty"
        )["counterparty"]
        .transform("size")
    )

    # Small value = regular recurrence.
    # Larger value = irregular recurrence.
    chronological[
        "counterparty_interval_regularity"
    ] = np.log1p(
        interval_variation
        / (
            typical_interval.abs()
            + 1.0
        )
    )

    # At least 3 transactions are required
    # to calculate meaningful recurrence.
    chronological.loc[
        counterparty_occurrences < 3,
        "counterparty_interval_regularity",
    ] = np.nan

    # Put the feature back into original row order.
    result.loc[
        chronological.index,
        "counterparty_interval_regularity",
    ] = chronological[
        "counterparty_interval_regularity"
    ]


    return result


def build_model_dataframe(
    df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Build the human-readable behavioural feature table.

    This step creates features only.
    It does not classify transactions as normal or anomalous.
    """

    _validate_columns(df)

    primary_account_id = (
        _infer_primary_account_id(df)
    )

    work = _add_counterparty(
        df,
        primary_account_id,
    )

    work = _add_calendar_features(
        work
    )

    work = _add_behavior_features(
        work
    )

    # Metadata is kept for debugging / inspection,
    # but it is not directly passed to the ML models.
    metadata_columns = [
        column
        for column in [
            "transaction_date",
            "type",
            "currency",
            "counterparty",
            "amount",
        ]
        if column in work.columns
    ]

    selected_columns = (
        metadata_columns
        + MODEL_FEATURES
    )

    return work[
        selected_columns
    ].copy()


def build_preprocessor() -> Pipeline:
    """
    Create numerical preprocessing pipeline.

    Median imputation:
        fills possible missing numerical values.

    RobustScaler:
        scales features while being less sensitive
        to extreme values than StandardScaler.
    """

    return Pipeline(
        steps=[
            (
                "imputer",
                SimpleImputer(
                    strategy="median",
                ),
            ),
            (
                "scaler",
                RobustScaler(),
            ),
        ]
    )


def prepare_features(
    df: pd.DataFrame,
) -> tuple[
    np.ndarray,
    Pipeline,
    list[str],
    pd.DataFrame,
]:
    """
    Convert raw transaction data into the numerical matrix
    used by Isolation Forest, LOF and PCA.

    Returns
    -------
    X:
        Numerical feature matrix.

    preprocessor:
        Fitted sklearn preprocessing pipeline.

    feature_names:
        Names of the 13 behavioural features.

    model_df:
        Human-readable dataframe before scaling.
    """

    model_df = build_model_dataframe(
        df
    )

    preprocessor = build_preprocessor()

    X = preprocessor.fit_transform(
        model_df[
            MODEL_FEATURES
        ]
    )

    X = np.asarray(
        X,
        dtype=np.float64,
    )

    if not np.isfinite(X).all():
        raise ValueError(
            "Preprocessing produced non-finite values."
        )

    feature_names = MODEL_FEATURES.copy()

    return (
        X,
        preprocessor,
        feature_names,
        model_df,
    )