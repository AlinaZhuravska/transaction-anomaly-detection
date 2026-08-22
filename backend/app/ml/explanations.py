from __future__ import annotations

import pandas as pd


STRONG_ANOMALY_PERCENTILE = 0.90
MAX_REASONS = 2


def _percentile_rank(
    values: pd.Series,
) -> pd.Series:
    """
    Convert values into relative percentile positions.

    Higher percentile means that the value is relatively
    unusual compared with the analysed account history.
    """

    numeric = pd.to_numeric(
        values,
        errors="coerce",
    )

    return numeric.rank(
        method="average",
        pct=True,
    )


def build_reason_scores(
    model_df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Calculate relative unusualness scores for behavioural features.

    These scores are used only for explanations.
    They do not change the anomaly-detection result.
    """

    result = pd.DataFrame(
        index=model_df.index,
    )

    # How unusual the amount is compared
    # with this specific counterparty.
    result[
        "amount_vs_counterparty"
    ] = _percentile_rank(
        model_df[
            "amount_vs_counterparty_typical"
        ].abs()
    )

    # How unusual the amount is compared
    # with transactions of the same type.
    result[
        "amount_vs_type"
    ] = _percentile_rank(
        model_df[
            "amount_vs_type_typical"
        ].abs()
    )

    # Repeated transactions with the same
    # counterparty on the same day.
    result[
        "same_counterparty_same_day"
    ] = _percentile_rank(
        model_df[
            "same_counterparty_same_day"
        ]
    )

    # Overall transaction activity on the same day.
    result[
        "transactions_same_day"
    ] = _percentile_rank(
        model_df[
            "transactions_same_day"
        ]
    )

    # Rare counterparties receive a higher rarity score.
    frequency_percentile = _percentile_rank(
        model_df[
            "counterparty_frequency_log"
        ]
    )

    result[
        "counterparty_rarity"
    ] = (
        1.0
        - frequency_percentile
    )

    # Irregular recurring behaviour.
    result[
        "interval_irregularity"
    ] = _percentile_rank(
        model_df[
            "counterparty_interval_regularity"
        ]
    )

    return result


def build_anomaly_reasons(
    row: pd.Series,
    feature_row: pd.Series,
    reason_row: pd.Series,
) -> list[str]:
    """
    Build concise user-friendly reasons for an anomaly.

    Similar reasons are combined so the user does not
    receive repetitive explanations.
    """

    reasons: list[
        tuple[float, str]
    ] = []

    counterparty = str(
        feature_row.get(
            "counterparty",
            "this counterparty",
        )
    )

    transaction_type = str(
        row.get(
            "type",
            "transaction",
        )
    )

    # ---------------------------------------------------------
    # AMOUNT
    # ---------------------------------------------------------

    counterparty_amount_score = reason_row[
        "amount_vs_counterparty"
    ]

    type_amount_score = reason_row[
        "amount_vs_type"
    ]

    counterparty_difference = float(
        feature_row[
            "amount_vs_counterparty_typical"
        ]
    )

    type_difference = float(
        feature_row[
            "amount_vs_type_typical"
        ]
    )

    unusual_for_counterparty = (
        pd.notna(counterparty_amount_score)
        and counterparty_amount_score
        >= STRONG_ANOMALY_PERCENTILE
    )

    unusual_for_type = (
        pd.notna(type_amount_score)
        and type_amount_score
        >= STRONG_ANOMALY_PERCENTILE
    )

    # If both amount checks agree in the same direction,
    # combine them into one user-friendly explanation.
    if (
        unusual_for_counterparty
        and unusual_for_type
        and (
            (
                counterparty_difference > 0
                and type_difference > 0
            )
            or (
                counterparty_difference < 0
                and type_difference < 0
            )
        )
    ):
        direction = (
            "high"
            if counterparty_difference > 0
            else "low"
        )

        reasons.append(
            (
                max(
                    float(counterparty_amount_score),
                    float(type_amount_score),
                ),
                (
                    f"The amount is unusually {direction} "
                    f"both for {counterparty} and compared "
                    f"with other {transaction_type} "
                    f"transactions in this account."
                ),
            )
        )

    else:
        if unusual_for_counterparty:
            direction = (
                "high"
                if counterparty_difference > 0
                else "low"
            )

            reasons.append(
                (
                    float(
                        counterparty_amount_score
                    ),
                    (
                        f"The amount is unusually {direction} "
                        f"compared with typical transactions "
                        f"with {counterparty}."
                    ),
                )
            )

        if unusual_for_type:
            direction = (
                "high"
                if type_difference > 0
                else "low"
            )

            reasons.append(
                (
                    float(
                        type_amount_score
                    ),
                    (
                        f"The amount is unusually {direction} "
                        f"compared with other "
                        f"{transaction_type} transactions "
                        f"in this account."
                    ),
                )
            )

    # ---------------------------------------------------------
    # SAME COUNTERPARTY / SAME DAY
    # ---------------------------------------------------------

    same_counterparty_score = reason_row[
        "same_counterparty_same_day"
    ]

    same_counterparty_count = float(
        feature_row[
            "same_counterparty_same_day"
        ]
    )

    repeated_same_counterparty = (
        pd.notna(same_counterparty_score)
        and same_counterparty_score
        >= STRONG_ANOMALY_PERCENTILE
        and same_counterparty_count > 1
    )

    if repeated_same_counterparty:
        reasons.append(
            (
                float(
                    same_counterparty_score
                ),
                (
                    f"Several payments to {counterparty} "
                    f"occurred on the same day, which is "
                    f"unusual for this account."
                ),
            )
        )

    # ---------------------------------------------------------
    # HIGH DAILY ACTIVITY
    # ---------------------------------------------------------

    daily_activity_score = reason_row[
        "transactions_same_day"
    ]

    daily_transaction_count = float(
        feature_row[
            "transactions_same_day"
        ]
    )

    unusual_daily_activity = (
        pd.notna(daily_activity_score)
        and daily_activity_score
        >= STRONG_ANOMALY_PERCENTILE
        and daily_transaction_count > 1
    )

    # Do not add this generic reason if the more specific
    # same-counterparty reason already explains the pattern.
    if (
        unusual_daily_activity
        and not repeated_same_counterparty
    ):
        reasons.append(
            (
                float(
                    daily_activity_score
                ),
                (
                    "This transaction occurred on a day "
                    "with unusually high account activity."
                ),
            )
        )

    # ---------------------------------------------------------
    # RARE COUNTERPARTY
    # ---------------------------------------------------------

    rarity_score = reason_row[
        "counterparty_rarity"
    ]

    if (
        pd.notna(rarity_score)
        and rarity_score
        >= STRONG_ANOMALY_PERCENTILE
    ):
        reasons.append(
            (
                float(
                    rarity_score
                ),
                (
                    f"Transactions with {counterparty} "
                    f"are rare in this account history."
                ),
            )
        )

    # ---------------------------------------------------------
    # IRREGULAR RECURRENCE
    # ---------------------------------------------------------

    interval_score = reason_row[
        "interval_irregularity"
    ]

    regularity_value = feature_row[
        "counterparty_interval_regularity"
    ]

    if (
        pd.notna(interval_score)
        and interval_score
        >= STRONG_ANOMALY_PERCENTILE
        and pd.notna(regularity_value)
    ):
        reasons.append(
            (
                float(
                    interval_score
                ),
                (
                    f"The timing of transactions with "
                    f"{counterparty} differs from its "
                    f"usual recurring pattern."
                ),
            )
        )

    # Strongest explanations first.
    reasons.sort(
        key=lambda item: item[0],
        reverse=True,
    )

    final_reasons: list[str] = []

    for _, text in reasons:
        if text not in final_reasons:
            final_reasons.append(
                text
            )

        if (
            len(final_reasons)
            >= MAX_REASONS
        ):
            break

    # Some anomalies come from a combination of features
    # rather than one individually extreme feature.
    if not final_reasons:
        final_reasons.append(
            "The combination of this transaction's "
            "characteristics differs from the account's "
            "usual behaviour."
        )

    return final_reasons


def build_anomaly_description(
    row: pd.Series,
    reasons: list[str],
) -> str:
    """
    Create a concise explanation intended for end users.
    """

    agreement = int(
        row[
            "model_agreement"
        ]
    )

    consensus = float(
        row[
            "consensus_anomaly_score"
        ]
    )

    anomaly_score = (
        consensus * 100
    )

    reason_text = " ".join(
        reasons
    )

    if agreement == 3:
        agreement_text = (
            "All 3 detection models agree that "
            "this transaction is highly unusual."
        )

    elif agreement == 2:
        agreement_text = (
            "2 of 3 detection models agree that "
            "this transaction is highly unusual."
        )

    elif agreement == 1:
        agreement_text = (
            "Only 1 of 3 detection models shows "
            "a strong anomaly signal."
        )

    else:
        agreement_text = (
            "The detection models show limited "
            "agreement about this transaction."
        )

    return (
        f"{reason_text} "
        f"The relative anomaly score is "
        f"{anomaly_score:.1f}/100. "
        f"{agreement_text} "
        f"This does not mean fraud, but the "
        f"transaction may be worth reviewing."
    )