"""Erkennt auffällige Transaktionen anhand nachvollziehbarer Regeln.

Die Erkennung bewertet Transaktionen nicht als Betrug. Sie zeigt lediglich
ungewöhnliche Mehrfachbuchungen und Beträge, die deutlich von der bisherigen
Historie abweichen.

Interne Transfers werden ausgeschlossen.
"""

from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd

from app.schemas import EvidenceTransaction
from app.services.recurring import detect_recurring_patterns


SETTLED_STATUSES = {
    "settled",
    "booked",
    "completed",
}

REQUIRED_COLUMNS = {
    "name",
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
class TransactionAnomaly:
    """Ein Kandidat für eine Decision Card."""

    id: str
    event_type: Literal[
        "duplicate_charge",
        "amount_anomaly",
    ]
    priority: Literal[
        "high",
        "medium",
        "low",
    ]
    status: str
    title: str
    risk: str
    impact: str
    cause: str
    confidence: int
    confidence_reason: str
    evidence_summary: str
    evidence: tuple[EvidenceTransaction, ...]
    options: tuple[str, ...]
    detected_amount: float


def _format_chf(value: float) -> str:
    sign = "-" if value < 0 else ""
    number = f"{abs(value):,.0f}".replace(",", "’")
    return f"{sign}CHF {number}"


def _stable_id(prefix: str, *parts: object) -> str:
    payload = "|".join(str(part) for part in parts)
    digest = hashlib.sha1(
        payload.encode("utf-8"),
    ).hexdigest()[:12]

    return f"{prefix}-{digest}"


def _validate_columns(frame: pd.DataFrame) -> None:
    missing = REQUIRED_COLUMNS - set(frame.columns)

    if missing:
        columns = ", ".join(sorted(missing))

        raise ValueError(
            f"Fehlende Spalten für die Anomalieerkennung: {columns}"
        )


def _prepare_transactions(frame: pd.DataFrame) -> pd.DataFrame:
    """Bereitet nur definitiv gebuchte externe Transaktionen vor."""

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
        & frame["direction"].isin(["income", "expense"])
    ].copy()

    transactions["value_date"] = pd.to_datetime(
        transactions["value_date"],
        errors="coerce",
    ).dt.date

    transactions["base_amount"] = pd.to_numeric(
        transactions["base_amount"],
        errors="coerce",
    ).round(2)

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

    transactions["name"] = (
        transactions["name"]
        .fillna("Transaktion")
        .astype(str)
    )

    transactions = transactions.dropna(
        subset=["value_date", "base_amount"]
    )

    transactions = transactions[
        transactions["base_amount"] > 0
    ].reset_index(drop=True)

    transactions["_row_id"] = np.arange(
        len(transactions),
        dtype=int,
    )

    return transactions


def _evidence_from_rows(
    rows: pd.DataFrame,
    limit: int = 6,
) -> tuple[EvidenceTransaction, ...]:
    """Erstellt Belege für die Detailansicht."""

    return tuple(
        EvidenceTransaction(
            date=row.value_date,
            account_id=str(row.account_id),
            counterparty=str(row.counterparty),
            amount=float(row.base_amount),
            transaction_name=str(row.name),
        )
        for row in rows.head(limit).itertuples()
    )


def _detect_duplicate_transactions(
    transactions: pd.DataFrame,
    minimum_amount: float,
    minimum_total: float,
) -> tuple[list[TransactionAnomaly], set[int]]:
    """Findet gleiche Buchungen am selben Tag."""

    anomalies: list[TransactionAnomaly] = []
    detected_rows: set[int] = set()

    expense_merchants = {
        (
            str(row.account_id),
            str(row.counterparty_normalized),
        )
        for row in transactions[
            transactions["direction"].eq("expense")
        ].itertuples()
    }

    income_is_possible_refund = transactions.apply(
        lambda row: (
            row["direction"] == "income"
            and (
                str(row["account_id"]),
                str(row["counterparty_normalized"]),
            )
            in expense_merchants
        ),
        axis=1,
    )

    eligible = transactions[
        transactions["direction"].eq("expense")
        | income_is_possible_refund
    ].copy()

    group_columns = [
        "account_id",
        "counterparty_normalized",
        "direction",
        "value_date",
        "base_amount",
    ]

    for group_key, group in eligible.groupby(
        group_columns,
        dropna=False,
    ):
        count = len(group)

        if count < 2:
            continue

        amount = float(group.iloc[0]["base_amount"])
        total = round(amount * count, 2)

        # Kleine doppelte Alltagszahlungen werden nur bei mindestens
        # drei identischen Buchungen als Auffälligkeit gemeldet.
        if (
            count < 3
            and amount < minimum_amount
            and total < minimum_total
        ):
            continue

        (
            account_id,
            _counterparty_normalized,
            direction,
            event_date,
            _group_amount,
        ) = group_key

        counterparty = str(
            group.iloc[0]["counterparty"]
        )

        score = min(
            99,
            72
            + max(0, count - 2) * 8
            + (8 if total >= 1_000 else 0)
            + (5 if total >= 5_000 else 0),
        )

        # Confidence beschreibt die Sicherheit der Erkennung.
        # Priority beschreibt die finanzielle Relevanz.
        priority: Literal["high", "medium", "low"] = (
            "high"
            if total >= 1_000
            else "medium"
        )

        if direction == "expense":
            title = "Ungewöhnliche Mehrfachbelastung"

            risk = (
                f"{count} gleiche Zahlungen an {counterparty} "
                f"über jeweils {_format_chf(amount)} wurden "
                "am selben Tag erkannt."
            )

            impact = (
                "Gemeinsamer Betrag der Zahlungsgruppe: "
                f"{_format_chf(total)}."
            )

            options = (
                "Belege und Bestellungen vergleichen",
                "Prüfen, ob mehrere Personen dieselbe Zahlung ausgelöst haben",
                "Unbekannte Belastung mit Bank oder Gegenpartei klären",
            )

        else:
            title = "Mehrfachen Zahlungseingang prüfen"

            risk = (
                f"{count} gleiche Zahlungseingänge von "
                f"{counterparty} über jeweils "
                f"{_format_chf(amount)} wurden am selben Tag erkannt."
            )

            impact = (
                "Gemeinsamer Betrag der Eingangsgruppe: "
                f"{_format_chf(total)}."
            )

            options = (
                "Zahlungsgrund und Referenzen vergleichen",
                "Prüfen, ob eine Rückerstattung mehrfach gebucht wurde",
                "Unklaren Eingang mit der Gegenpartei klären",
            )

        anomalies.append(
            TransactionAnomaly(
                id=_stable_id(
                    "duplicate",
                    account_id,
                    counterparty,
                    direction,
                    event_date,
                    amount,
                ),
                event_type="duplicate_charge",
                priority=priority,
                status="Prüfung empfohlen",
                title=title,
                risk=risk,
                impact=impact,
                cause=(
                    "Gleiches Konto, gleiche Gegenpartei, "
                    "gleicher Buchungstag und gleicher Betrag."
                ),
                confidence=score,
                confidence_reason=(
                    "Hohe Zuverlässigkeit durch die exakte Übereinstimmung "
                    "mehrerer Transaktionsmerkmale. Dies ist keine "
                    "Betrugsbewertung."
                ),
                evidence_summary=(
                    f"{count} passende Transaktionen gefunden."
                ),
                evidence=_evidence_from_rows(
                    group.sort_values("name")
                ),
                options=options,
                detected_amount=total,
            )
        )

        detected_rows.update(
            int(row_id)
            for row_id in group["_row_id"]
        )

    return anomalies, detected_rows


def _detect_merchant_amount_anomalies(
    transactions: pd.DataFrame,
    excluded_row_ids: set[int],
    minimum_history: int,
    minimum_amount: float,
) -> tuple[list[TransactionAnomaly], set[int]]:
    """Vergleicht einen Betrag mit früheren Zahlungen derselben Gegenpartei."""

    anomalies: list[TransactionAnomaly] = []
    detected_rows: set[int] = set()

    expenses = transactions[
        transactions["direction"].eq("expense")
    ].copy()

    group_columns = [
        "account_id",
        "counterparty_normalized",
    ]

    for (
        account_id,
        _counterparty_normalized,
    ), group in expenses.groupby(
        group_columns,
        dropna=False,
    ):
        if len(group) < minimum_history:
            continue

        values = group["base_amount"].astype(float).to_numpy()
        median = float(np.median(values))
        mad = float(np.median(np.abs(values - median)))

        if median <= 0:
            continue

        for _, row in group.iterrows():
            row_id = int(row["_row_id"])

            if row_id in excluded_row_ids:
                continue

            amount = float(row["base_amount"])
            ratio = amount / median

            if (
                amount < minimum_amount
                or ratio < 2.5
                or amount < median + 100
            ):
                continue

            if mad > 0:
                robust_z = (
                    amount - median
                ) / (1.4826 * mad)

                if robust_z < 4:
                    continue
            else:
                robust_z = math.inf

            score = min(
                99,
                65
                + min(
                    20,
                    int(round((ratio - 1) * 3)),
                )
                + min(
                    14,
                    int(robust_z)
                    if math.isfinite(robust_z)
                    else 14,
                ),
            )

            priority: Literal["high", "medium", "low"] = (
                "high"
                if score >= 85 or amount >= 1_000
                else "medium"
            )

            counterparty = str(row["counterparty"])

            baseline_rows = group[
                group["_row_id"].ne(row_id)
            ].copy()

            baseline_rows["_distance"] = (
                baseline_rows["base_amount"].astype(float)
                - median
            ).abs()

            baseline_rows = baseline_rows.sort_values(
                ["_distance", "value_date"],
                ascending=[True, False],
            ).head(3)

            evidence_rows = pd.concat(
                [
                    row.to_frame().T,
                    baseline_rows,
                ],
                ignore_index=True,
            )

            anomalies.append(
                TransactionAnomaly(
                    id=_stable_id(
                        "amount",
                        account_id,
                        counterparty,
                        row["value_date"],
                        amount,
                        row["name"],
                    ),
                    event_type="amount_anomaly",
                    priority=priority,
                    status="Ungewöhnlicher Betrag",
                    title="Ungewöhnlich hoher Betrag",
                    risk=(
                        f"Die Zahlung an {counterparty} über "
                        f"{_format_chf(amount)} liegt deutlich über "
                        "den bisherigen Zahlungen."
                    ),
                    impact=(
                        "Abweichung vom typischen Betrag: "
                        f"{_format_chf(amount - median)}."
                    ),
                    cause=(
                        f"Der historische Median bei {counterparty} "
                        f"beträgt {_format_chf(median)}. "
                        f"Die aktuelle Zahlung ist {ratio:.1f}-mal so hoch."
                    ),
                    confidence=score,
                    confidence_reason=(
                        "Die Einschätzung basiert auf einer robusten "
                        "Median- und MAD-Abweichung. Dies ist keine "
                        "Betrugsbewertung."
                    ),
                    evidence_summary=(
                        "Die auffällige Zahlung wird mit bis zu drei "
                        "typischen Zahlungen verglichen."
                    ),
                    evidence=_evidence_from_rows(evidence_rows),
                    options=(
                        "Rechnung oder Kaufbeleg prüfen",
                        "Betrag mit früheren Zahlungen vergleichen",
                        "Unbekannte Zahlung mit Bank oder Gegenpartei klären",
                    ),
                    detected_amount=amount,
                )
            )

            detected_rows.add(row_id)

    return anomalies, detected_rows


def _detect_account_level_anomalies(
    frame: pd.DataFrame,
    transactions: pd.DataFrame,
    excluded_row_ids: set[int],
    minimum_amount: float,
) -> list[TransactionAnomaly]:
    """Findet sehr hohe Einzelzahlungen ohne ausreichende Händlerhistorie."""

    anomalies: list[TransactionAnomaly] = []

    expenses = transactions[
        transactions["direction"].eq("expense")
    ].copy()

    recurring_keys = {
        (
            str(pattern.account_id),
            str(pattern.counterparty_normalized),
        )
        for pattern in detect_recurring_patterns(frame)
        if pattern.direction == "expense"
    }

    for account_id, group in expenses.groupby(
        "account_id",
        dropna=False,
    ):
        if len(group) < 20:
            continue

        threshold = max(
            minimum_amount,
            float(
                group["base_amount"].quantile(0.99)
            ),
        )

        candidates = group[
            group["base_amount"].ge(threshold)
        ].sort_values(
            "base_amount",
            ascending=False,
        )

        for _, row in candidates.iterrows():
            row_id = int(row["_row_id"])

            recurring_key = (
                str(account_id),
                str(row["counterparty_normalized"]),
            )

            if (
                row_id in excluded_row_ids
                or recurring_key in recurring_keys
            ):
                continue

            amount = float(row["base_amount"])
            ratio = amount / max(1.0, threshold)

            score = min(
                94,
                78
                + min(
                    16,
                    int(round((ratio - 1) * 10)),
                ),
            )

            priority: Literal["high", "medium", "low"] = (
                "high" if score >= 85 else "medium"
            )

            counterparty = str(row["counterparty"])

            anomalies.append(
                TransactionAnomaly(
                    id=_stable_id(
                        "account-amount",
                        account_id,
                        counterparty,
                        row["value_date"],
                        amount,
                        row["name"],
                    ),
                    event_type="amount_anomaly",
                    priority=priority,
                    status="Hoher Einzelbetrag",
                    title="Aussergewöhnlich hoher Einzelbetrag",
                    risk=(
                        f"Eine Zahlung an {counterparty} über "
                        f"{_format_chf(amount)} gehört zu den höchsten "
                        f"Zahlungen auf {account_id}."
                    ),
                    impact=(
                        "Einmalige Liquiditätsbelastung: "
                        f"{_format_chf(amount)}."
                    ),
                    cause=(
                        "Der Betrag liegt im obersten Prozent der "
                        "historischen Ausgaben dieses Kontos und ist "
                        "kein erkanntes wiederkehrendes Zahlungsmuster."
                    ),
                    confidence=score,
                    confidence_reason=(
                        "Die Einschätzung basiert auf der Position des "
                        "Betrags in der historischen Verteilung. Dies "
                        "ist keine Betrugsbewertung."
                    ),
                    evidence_summary=(
                        "Eine auffällige Transaktion gefunden."
                    ),
                    evidence=_evidence_from_rows(
                        row.to_frame().T
                    ),
                    options=(
                        "Zahlungszweck und Beleg prüfen",
                        "Prüfen, ob der Betrag geplant war",
                        "Unbekannte Zahlung mit Bank oder Gegenpartei klären",
                    ),
                    detected_amount=amount,
                )
            )

    return anomalies


def detect_transaction_anomalies(
    frame: pd.DataFrame,
    minimum_duplicate_amount: float = 50.0,
    minimum_duplicate_total: float = 250.0,
    minimum_merchant_history: int = 5,
    minimum_merchant_outlier_amount: float = 100.0,
    minimum_account_outlier_amount: float = 1_000.0,
) -> list[TransactionAnomaly]:
    """Liefert alle starken und nachvollziehbaren Auffälligkeiten.

    Die Funktion priorisiert die Kandidaten, begrenzt ihre Anzahl aber
    absichtlich nicht. Die Auswahl der maximal drei Decision Cards
    erfolgt später in decisions.py.
    """

    transactions = _prepare_transactions(frame)

    if transactions.empty:
        return []

    duplicate_anomalies, duplicate_rows = (
        _detect_duplicate_transactions(
            transactions=transactions,
            minimum_amount=minimum_duplicate_amount,
            minimum_total=minimum_duplicate_total,
        )
    )

    merchant_anomalies, merchant_rows = (
        _detect_merchant_amount_anomalies(
            transactions=transactions,
            excluded_row_ids=duplicate_rows,
            minimum_history=minimum_merchant_history,
            minimum_amount=minimum_merchant_outlier_amount,
        )
    )

    account_anomalies = _detect_account_level_anomalies(
        frame=frame,
        transactions=transactions,
        excluded_row_ids=duplicate_rows | merchant_rows,
        minimum_amount=minimum_account_outlier_amount,
    )

    anomalies = (
        duplicate_anomalies
        + merchant_anomalies
        + account_anomalies
    )

    priority_order = {
        "high": 0,
        "medium": 1,
        "low": 2,
    }

    return sorted(
        anomalies,
        key=lambda anomaly: (
            priority_order.get(anomaly.priority, 3),
            -anomaly.confidence,
            -anomaly.detected_amount,
            anomaly.id,
        ),
    )
