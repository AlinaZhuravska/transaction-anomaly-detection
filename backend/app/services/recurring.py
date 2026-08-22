"""Erkennt regelmässige Einnahmen und Ausgaben.

Das Modul erkennt wiederkehrende Zahlungen, möglicherweise fehlende
Zahlungseingänge und gestiegene regelmässige Ausgaben.

Transfers zwischen eigenen Konten und Rückerstattungen werden nicht als
erwartete Kundenzahlungen behandelt.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd


SETTLED_STATUSES = {
    "settled",
    "booked",
    "completed",
}

REQUIRED_COLUMNS = {
    "type",
    "status",
    "direction",
    "account_id",
    "value_date",
    "base_amount",
    "counterparty",
    "counterparty_normalized",
    "is_internal_transfer",
}


@dataclass(frozen=True)
class RecurringPattern:
    """Beschreibt ein erkanntes wiederkehrendes Zahlungsmuster."""

    counterparty: str
    counterparty_normalized: str
    direction: str
    account_id: str

    occurrences: int
    first_date: date
    last_date: date
    next_expected_date: date

    median_interval_days: int
    interval_mad_days: float
    tolerance_days: int

    median_amount: float
    amount_mad: float

    frequency: str
    confidence: int


def _validate_columns(frame: pd.DataFrame) -> None:
    """Prüft, ob alle benötigten Spalten vorhanden sind."""

    missing_columns = REQUIRED_COLUMNS - set(frame.columns)

    if missing_columns:
        missing = ", ".join(sorted(missing_columns))
        raise ValueError(
            f"Fehlende Spalten für die Mustererkennung: {missing}"
        )


def _mad(values: np.ndarray) -> float:
    """Berechnet die robuste mediane absolute Abweichung."""

    if len(values) == 0:
        return 0.0

    median = float(np.median(values))

    return float(
        np.median(
            np.abs(values - median)
        )
    )


def _frequency(interval_days: int) -> str | None:
    """Ordnet einen typischen Abstand einer Zahlungsfrequenz zu."""

    if 5 <= interval_days <= 9:
        return "weekly"

    if 25 <= interval_days <= 35:
        return "monthly"

    if 75 <= interval_days <= 105:
        return "quarterly"

    if 350 <= interval_days <= 380:
        return "yearly"

    return None


def _add_months(value: date, months: int) -> date:
    """Verschiebt ein Datum um vollständige Kalendermonate."""

    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1

    day = min(
        value.day,
        calendar.monthrange(year, month)[1],
    )

    return date(year, month, day)


def _next_expected_date(
    last_date: date,
    frequency: str,
    median_interval_days: int,
) -> date:
    """Berechnet das nächste erwartete Zahlungsdatum."""

    if frequency == "weekly":
        return last_date + timedelta(days=7)

    if frequency == "monthly":
        return _add_months(last_date, 1)

    if frequency == "quarterly":
        return _add_months(last_date, 3)

    if frequency == "yearly":
        return _add_months(last_date, 12)

    return last_date + timedelta(
        days=median_interval_days
    )


def _clean_transactions(
    frame: pd.DataFrame,
) -> pd.DataFrame:
    """Bereitet gebuchte Transaktionen für die Analyse vor."""

    _validate_columns(frame)

    if frame.empty:
        return frame.copy()

    statuses = (
        frame["status"]
        .fillna("")
        .astype(str)
        .str.casefold()
    )

    transaction_types = (
        frame["type"]
        .fillna("")
        .astype(str)
        .str.casefold()
    )

    internal_transfers = (
        frame["is_internal_transfer"]
        .fillna(False)
        .astype(bool)
    )

    transactions = frame[
        statuses.isin(SETTLED_STATUSES)
        & ~transaction_types.eq("transfer")
        & ~internal_transfers
        & frame["direction"].isin(
            ["income", "expense"]
        )
    ].copy()

    transactions["value_date"] = pd.to_datetime(
        transactions["value_date"],
        errors="coerce",
    ).dt.date

    transactions["base_amount"] = pd.to_numeric(
        transactions["base_amount"],
        errors="coerce",
    )

    transactions["counterparty"] = (
        transactions["counterparty"]
        .fillna("Unbekannt")
        .astype(str)
    )

    transactions["counterparty_normalized"] = (
        transactions["counterparty_normalized"]
        .fillna("")
        .astype(str)
    )

    transactions["account_id"] = (
        transactions["account_id"]
        .fillna("unknown")
        .astype(str)
    )

    transactions = transactions.dropna(
        subset=[
            "value_date",
            "base_amount",
        ]
    )

    transactions = transactions[
        transactions["base_amount"] > 0
    ]

    return transactions


def _remove_refund_incomes(
    transactions: pd.DataFrame,
) -> pd.DataFrame:
    """
    Entfernt wahrscheinliche Rückerstattungen.

    Wenn dieselbe Gegenpartei auf demselben Konto sowohl als Ausgabe
    als auch als Einnahme vorkommt, wird die Einnahme für die
    Mustererkennung als wahrscheinliche Rückerstattung behandelt.
    """

    expenses = transactions[
        transactions["direction"].eq("expense")
    ]

    expense_keys = set(
        zip(
            expenses["account_id"],
            expenses["counterparty_normalized"],
        )
    )

    refund_mask = transactions.apply(
        lambda row: (
            row["direction"] == "income"
            and (
                row["account_id"],
                row["counterparty_normalized"],
            )
            in expense_keys
        ),
        axis=1,
    )

    return transactions[
        ~refund_mask
    ].copy()


def _required_occurrences(
    frequency: str,
    minimum_occurrences: int,
) -> int:
    """Definiert die minimale Zahl historischer Beobachtungen."""

    if frequency == "weekly":
        return max(4, minimum_occurrences)

    return max(3, minimum_occurrences)


def _recurring_confidence(
    occurrences: int,
    frequency: str,
    median_interval: int,
    interval_mad: float,
    median_amount: float,
    amount_mad: float,
) -> int:
    """Berechnet die Confidence aus Häufigkeit und Stabilität."""

    target_occurrences = {
        "weekly": 8,
        "monthly": 6,
        "quarterly": 4,
        "yearly": 3,
    }[frequency]

    occurrence_score = min(
        1.0,
        occurrences / target_occurrences,
    )

    interval_score = max(
        0.0,
        1.0
        - interval_mad
        / max(
            1.0,
            float(median_interval),
        ),
    )

    amount_score = max(
        0.0,
        1.0
        - amount_mad
        / max(
            1.0,
            median_amount,
        ),
    )

    confidence = round(
        100
        * (
            0.45 * occurrence_score
            + 0.35 * interval_score
            + 0.20 * amount_score
        )
    )

    return max(
        0,
        min(
            100,
            confidence,
        ),
    )


def detect_recurring_patterns(
    frame: pd.DataFrame,
    minimum_occurrences: int = 3,
) -> list[RecurringPattern]:
    """Erkennt glaubwürdige wiederkehrende Zahlungen."""

    transactions = _clean_transactions(frame)
    transactions = _remove_refund_incomes(
        transactions
    )

    if transactions.empty:
        return []

    patterns: list[RecurringPattern] = []

    group_columns = [
        "counterparty_normalized",
        "direction",
        "account_id",
    ]

    for (
        counterparty_normalized,
        direction,
        account_id,
    ), group in transactions.groupby(
        group_columns,
        dropna=False,
    ):
        group = group.sort_values(
            "value_date"
        )

        unique_dates = sorted(
            set(
                group["value_date"].tolist()
            )
        )

        if len(unique_dates) < 2:
            continue

        intervals = np.array(
            [
                (current - previous).days
                for previous, current in zip(
                    unique_dates[:-1],
                    unique_dates[1:],
                )
            ],
            dtype=float,
        )

        median_interval = int(
            round(
                float(
                    np.median(intervals)
                )
            )
        )

        frequency = _frequency(
            median_interval
        )

        if frequency is None:
            continue

        required_occurrences = _required_occurrences(
            frequency=frequency,
            minimum_occurrences=minimum_occurrences,
        )

        if len(unique_dates) < required_occurrences:
            continue

        interval_mad = _mad(intervals)

        interval_variation = (
            interval_mad
            / max(
                1.0,
                float(median_interval),
            )
        )

        # Unregelmässige Käufe sollen nicht als Vertrag oder
        # wiederkehrende Verpflichtung erkannt werden.
        if interval_variation > 0.30:
            continue

        amounts = (
            group["base_amount"]
            .astype(float)
            .to_numpy()
        )

        median_amount = float(
            np.median(amounts)
        )

        amount_mad = _mad(amounts)

        amount_variation = (
            amount_mad
            / max(
                1.0,
                median_amount,
            )
        )

        # Bei erwarteten Einnahmen muss der Betrag relativ stabil sein.
        # Dadurch werden zufällige Rückzahlungen nicht als Kundenzahlung
        # interpretiert.
        if (
            direction == "income"
            and amount_variation > 0.30
        ):
            continue

        confidence = _recurring_confidence(
            occurrences=len(unique_dates),
            frequency=frequency,
            median_interval=median_interval,
            interval_mad=interval_mad,
            median_amount=median_amount,
            amount_mad=amount_mad,
        )

        if confidence < 60:
            continue

        tolerance_days = max(
            2,
            min(
                10,
                int(
                    round(
                        2 * interval_mad
                    )
                )
                or 2,
            ),
        )

        first_date = unique_dates[0]
        last_date = unique_dates[-1]

        next_expected = _next_expected_date(
            last_date=last_date,
            frequency=frequency,
            median_interval_days=median_interval,
        )

        patterns.append(
            RecurringPattern(
                counterparty=str(
                    group.iloc[-1]["counterparty"]
                ),
                counterparty_normalized=str(
                    counterparty_normalized
                ),
                direction=str(direction),
                account_id=str(account_id),
                occurrences=len(unique_dates),
                first_date=first_date,
                last_date=last_date,
                next_expected_date=next_expected,
                median_interval_days=median_interval,
                interval_mad_days=round(
                    interval_mad,
                    2,
                ),
                tolerance_days=tolerance_days,
                median_amount=round(
                    median_amount,
                    2,
                ),
                amount_mad=round(
                    amount_mad,
                    2,
                ),
                frequency=frequency,
                confidence=confidence,
            )
        )

    return sorted(
        patterns,
        key=lambda pattern: (
            pattern.next_expected_date,
            -pattern.confidence,
        ),
    )


def missing_expected_incomes(
    patterns: list[RecurringPattern],
    as_of_date: date,
) -> list[RecurringPattern]:
    """
    Findet aktuelle, aber noch nicht erkannte Zahlungseingänge.

    Sehr alte Muster werden nicht mehr als fehlende Zahlung angezeigt,
    weil ein Vertrag oder eine Geschäftsbeziehung beendet sein könnte.
    """

    missing: list[RecurringPattern] = []

    for pattern in patterns:
        if pattern.direction != "income":
            continue

        if pattern.confidence < 70:
            continue

        expected_with_tolerance = (
            pattern.next_expected_date
            + timedelta(
                days=pattern.tolerance_days
            )
        )

        if as_of_date <= expected_with_tolerance:
            continue

        overdue_days = (
            as_of_date
            - pattern.next_expected_date
        ).days

        maximum_relevant_delay = (
            pattern.median_interval_days
            + pattern.tolerance_days
        )

        if overdue_days > maximum_relevant_delay:
            continue

        missing.append(pattern)

    return sorted(
        missing,
        key=lambda pattern: (
            -pattern.confidence,
            -pattern.median_amount,
        ),
    )


def _increase_confidence(
    occurrences: int,
    baseline: float,
    baseline_mad: float,
    change: float,
    minimum_increase: float,
    recurring_confidence: int,
) -> int:
    """Berechnet die Confidence einer erkannten Kostensteigerung."""

    occurrence_score = min(
        1.0,
        occurrences / 6,
    )

    stability_score = max(
        0.0,
        1.0
        - baseline_mad
        / max(
            1.0,
            baseline,
        ),
    )

    magnitude_score = min(
        1.0,
        change
        / max(
            minimum_increase,
            0.25,
        ),
    )

    pattern_score = recurring_confidence / 100

    confidence = round(
        100
        * (
            0.30 * occurrence_score
            + 0.30 * stability_score
            + 0.20 * magnitude_score
            + 0.20 * pattern_score
        )
    )

    return max(
        50,
        min(
            99,
            confidence,
        ),
    )


def detect_expense_increases(
    frame: pd.DataFrame,
    minimum_increase: float = 0.10,
) -> list[dict]:
    """
    Erkennt gestiegene regelmässige Ausgaben.

    Eine einzelne teure Einkaufstransaktion reicht nicht aus. Die
    Gegenpartei muss zuerst als regelmässige Ausgabe erkannt werden.
    """

    transactions = _clean_transactions(frame)

    if transactions.empty:
        return []

    patterns = detect_recurring_patterns(frame)

    recurring_expenses = {
        (
            pattern.counterparty_normalized,
            pattern.account_id,
        ): pattern
        for pattern in patterns
        if (
            pattern.direction == "expense"
            and pattern.frequency
            in {
                "monthly",
                "quarterly",
                "yearly",
            }
        )
    }

    if not recurring_expenses:
        return []

    expenses = transactions[
        transactions["direction"].eq("expense")
    ].copy()

    increases: list[dict] = []

    group_columns = [
        "counterparty_normalized",
        "account_id",
    ]

    for (
        counterparty_normalized,
        account_id,
    ), group in expenses.groupby(
        group_columns,
        dropna=False,
    ):
        pattern_key = (
            str(counterparty_normalized),
            str(account_id),
        )

        pattern = recurring_expenses.get(
            pattern_key
        )

        if pattern is None:
            continue

        group = group.sort_values(
            "value_date"
        )

        # Mindestens drei Werte für die Basis und ein aktueller Wert.
        if len(group) < 4:
            continue

        previous = group.iloc[:-1]

        baseline_values = (
            previous["base_amount"]
            .astype(float)
            .to_numpy()
        )

        baseline = float(
            np.median(
                baseline_values
            )
        )

        baseline_mad = _mad(
            baseline_values
        )

        if baseline <= 0:
            continue

        baseline_variation = (
            baseline_mad
            / max(
                1.0,
                baseline,
            )
        )

        # Bei stark schwankenden bisherigen Beträgen kann nicht seriös
        # von einer Kostensteigerung gesprochen werden.
        if baseline_variation > 0.20:
            continue

        latest = float(
            group.iloc[-1]["base_amount"]
        )

        change = (
            latest - baseline
        ) / baseline

        if change < minimum_increase:
            continue

        confidence = _increase_confidence(
            occurrences=len(group),
            baseline=baseline,
            baseline_mad=baseline_mad,
            change=change,
            minimum_increase=minimum_increase,
            recurring_confidence=pattern.confidence,
        )

        increases.append(
            {
                "counterparty": str(
                    group.iloc[-1]["counterparty"]
                ),
                "counterparty_normalized": str(
                    counterparty_normalized
                ),
                "account_id": str(account_id),
                "baseline": round(
                    baseline,
                    2,
                ),
                "latest": round(
                    latest,
                    2,
                ),
                "increase_percent": round(
                    change * 100
                ),
                "confidence": confidence,
                "latest_date": group.iloc[-1][
                    "value_date"
                ],
            }
        )

    return sorted(
        increases,
        key=lambda item: (
            -item["confidence"],
            -item["increase_percent"],
        ),
    )
