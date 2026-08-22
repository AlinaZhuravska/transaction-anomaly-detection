"""Trennt private und geschäftliche Konten vor der Analyse.

Account1 wird als privat und Account3 als geschäftlich behandelt.
Die Trennung erfolgt vor KPI, Prognose und Decision Cards.
"""

from __future__ import annotations

import re
from typing import Literal

import pandas as pd

from app.config import Settings


AccountScope = Literal[
    "private",
    "business",
    "all",
]


BUSINESS_WORDS = (
    "geschäft",
    "geschaeft",
    "business",
    "company",
    "corporate",
    "firma",
    "firmen",
)


PRIVATE_WORDS = (
    "privat",
    "personal",
)


def _account_id_from_filename(
    filename: str,
) -> str | None:
    """Liest die Account-ID aus einem CSV-Dateinamen."""

    match = re.search(
        r"(?:^|_)Account(\d+)(?:_|\.)",
        filename,
        re.IGNORECASE,
    )

    if match is None:
        return None

    return f"Account{match.group(1)}"


def _scope_from_label(
    label: str,
) -> str | None:
    """Versucht, den Kontobereich aus dem Kontonamen zu erkennen."""

    normalized = label.casefold()

    if any(
        word in normalized
        for word in BUSINESS_WORDS
    ):
        return "business"

    if any(
        word in normalized
        for word in PRIVATE_WORDS
    ):
        return "private"

    return None


def account_scope_registry(
    frame: pd.DataFrame,
    settings: Settings,
) -> dict[str, str]:
    """Erstellt die Zuordnung zwischen Konto und Kontobereich.

    Die Konfiguration der CSV-Dateien hat Vorrang vor automatisch
    erkannten Kontonamen. Ein Name wie KK-Konto sagt allein nicht,
    ob ein Konto privat oder geschäftlich ist.
    """

    registry: dict[str, str] = {}

    loaded_files = set(
        frame[
            "source_file"
        ].astype(str).unique()
    )

    # Explizite private CSV-Dateien aus config.py.
    for filename in settings.private_csv_files:
        if filename not in loaded_files:
            continue

        account_id = _account_id_from_filename(
            filename
        )

        if account_id is not None:
            registry[account_id] = "private"

    # Explizite geschäftliche CSV-Dateien aus config.py.
    for filename in settings.business_csv_files:
        if filename not in loaded_files:
            continue

        account_id = _account_id_from_filename(
            filename
        )

        if account_id is not None:
            registry[account_id] = "business"

    # Falls eine Datei nicht konfiguriert wurde,
    # versuchen wir den Bereich aus dem Label zu erkennen.
    source_accounts = frame[
        [
            "source_id",
            "source_label",
        ]
    ].rename(
        columns={
            "source_id": "account_id",
            "source_label": "label",
        }
    )

    target_accounts = frame[
        [
            "target_id",
            "target_label",
        ]
    ].rename(
        columns={
            "target_id": "account_id",
            "target_label": "label",
        }
    )

    label_pairs = pd.concat(
        [
            source_accounts,
            target_accounts,
        ],
        ignore_index=True,
    )

    label_pairs = label_pairs[
        label_pairs[
            "account_id"
        ]
        .astype(str)
        .str.casefold()
        .str.startswith("account")
    ]

    for row in label_pairs.itertuples(
        index=False
    ):
        account_id = str(
            row.account_id
        )

        # Explizite Konfiguration nicht überschreiben.
        if account_id in registry:
            continue

        inferred_scope = _scope_from_label(
            str(row.label)
        )

        if inferred_scope is not None:
            registry[
                account_id
            ] = inferred_scope

    # Ein unbekanntes Reserve- oder Kartenkonto darf einen
    # bekannten Bereich übernehmen. Bereits explizit getrennte
    # Konten werden dadurch nicht zusammengeführt.
    changed = True

    while changed:
        changed = False

        transfers = frame[
            frame["type"].eq("transfer")
        ]

        for row in transfers.itertuples(
            index=False
        ):
            source_id = str(
                row.source_id
            )
            target_id = str(
                row.target_id
            )

            source_scope = registry.get(
                source_id
            )
            target_scope = registry.get(
                target_id
            )

            if (
                source_scope is not None
                and target_scope is None
            ):
                registry[
                    target_id
                ] = source_scope
                changed = True

            elif (
                target_scope is not None
                and source_scope is None
            ):
                registry[
                    source_id
                ] = target_scope
                changed = True

    return registry


def select_account_scope(
    frame: pd.DataFrame,
    settings: Settings,
    scope: AccountScope,
) -> pd.DataFrame:
    """Wählt private, geschäftliche oder alle Transaktionen.

    Ein Transfer innerhalb desselben Bereichs ist neutral.

    Ein Transfer von privat nach geschäftlich ist:
    - eine Ausgabe für private;
    - ein Eingang für business.

    Ein Transfer von geschäftlich nach privat ist:
    - eine Ausgabe für business;
    - ein Eingang für private.
    """

    if scope not in {
        "private",
        "business",
        "all",
    }:
        raise ValueError(
            f"Unbekannter Kontobereich: {scope}"
        )

    if scope == "all":
        result = frame.copy()
        result["analysis_scope"] = "all"

        return result.sort_values(
            [
                "value_date",
                "name",
            ]
        ).reset_index(
            drop=True
        )

    registry = account_scope_registry(
        frame=frame,
        settings=settings,
    )

    result = frame.copy()

    result["source_scope"] = (
        result["source_id"]
        .map(registry)
    )

    result["target_scope"] = (
        result["target_id"]
        .map(registry)
    )

    # Normale Transaktion gehört zum Konto,
    # über das sie gebucht wurde.
    regular_transaction = (
        ~result["type"].eq("transfer")
    )

    regular_scope = (
        result["account_id"]
        .map(registry)
    )

    keep_regular = (
        regular_transaction
        & regular_scope.eq(scope)
    )

    # Transfer wird berücksichtigt, wenn mindestens
    # eine Seite zum ausgewählten Bereich gehört.
    transfer = result[
        "type"
    ].eq("transfer")

    source_inside = result[
        "source_scope"
    ].eq(scope)

    target_inside = result[
        "target_scope"
    ].eq(scope)

    keep_transfer = (
        transfer
        & (
            source_inside
            | target_inside
        )
    )

    keep = (
        keep_regular
        | keep_transfer
    )

    result = result.loc[
        keep
    ].copy()

    # Geld verlässt den ausgewählten Bereich.
    outgoing = (
        result["type"].eq("transfer")
        & result["source_scope"].eq(scope)
        & ~result["target_scope"].eq(scope)
    )

    # Geld kommt in den ausgewählten Bereich.
    incoming = (
        result["type"].eq("transfer")
        & result["target_scope"].eq(scope)
        & ~result["source_scope"].eq(scope)
    )

    # Beide Konten gehören zum selben Bereich.
    internal = (
        result["type"].eq("transfer")
        & result["source_scope"].eq(scope)
        & result["target_scope"].eq(scope)
    )

    # Ausgehender Transfer.
    result.loc[
        outgoing,
        "direction",
    ] = "expense"

    result.loc[
        outgoing,
        "signed_amount",
    ] = -result.loc[
        outgoing,
        "base_amount",
    ]

    result.loc[
        outgoing,
        "account_id",
    ] = result.loc[
        outgoing,
        "source_id",
    ]

    outgoing_labels = result.loc[
        outgoing,
        "target_label",
    ]

    result.loc[
        outgoing,
        "counterparty",
    ] = outgoing_labels.where(
        outgoing_labels.ne(""),
        result.loc[
            outgoing,
            "target_id",
        ],
    )

    # Eingehender Transfer.
    result.loc[
        incoming,
        "direction",
    ] = "income"

    result.loc[
        incoming,
        "signed_amount",
    ] = result.loc[
        incoming,
        "base_amount",
    ]

    result.loc[
        incoming,
        "account_id",
    ] = result.loc[
        incoming,
        "target_id",
    ]

    incoming_labels = result.loc[
        incoming,
        "source_label",
    ]

    result.loc[
        incoming,
        "counterparty",
    ] = incoming_labels.where(
        incoming_labels.ne(""),
        result.loc[
            incoming,
            "source_id",
        ],
    )

    # Bereichsübergreifende Transfers sind für den
    # ausgewählten Bereich echte Ein- oder Ausgänge.
    result.loc[
        outgoing | incoming,
        "is_internal_transfer",
    ] = False

    # Bereichsinterne Transfers verändern den Cashflow nicht.
    result.loc[
        internal,
        "direction",
    ] = "neutral"

    result.loc[
        internal,
        "signed_amount",
    ] = 0.0

    result.loc[
        internal,
        "is_internal_transfer",
    ] = True

    # Gegenpartei nach Änderungen erneut normalisieren.
    result[
        "counterparty_normalized"
    ] = (
        result["counterparty"]
        .astype(str)
        .str.casefold()
        .str.replace(
            r"[^a-z0-9äöü]+",
            " ",
            regex=True,
        )
        .str.strip()
    )

    result[
        "analysis_scope"
    ] = scope

    if result.empty:
        available_mapping = ", ".join(
            (
                f"{account_id}={account_scope}"
            )
            for account_id, account_scope
            in sorted(registry.items())
        )

        raise ValueError(
            f"Keine Transaktionen für '{scope}' gefunden. "
            "Erkannte Zuordnung: "
            f"{available_mapping or 'unbekannt'}."
        )

    return result.sort_values(
        [
            "value_date",
            "name",
        ]
    ).reset_index(
        drop=True
    )
