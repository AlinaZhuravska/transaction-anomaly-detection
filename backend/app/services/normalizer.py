"""Diese Datei prüft und vereinheitlicht die Transaktionsdaten. 
Dadurch können alle weiteren Analysen mit sauberen Daten arbeiten."""
from __future__ import annotations

import numpy as np
import pandas as pd


EXPECTED_HEADERS = (
    "name",
    "type",
    "source_id",
    "source_label",
    "target_id",
    "target_label",
    "transaction_date",
    "value_date",
    "amount",
    "currency",
    "status",
    "exchange_rate",
    "base_amount",
    "base_currency",
    "description",
)

REQUIRED_HEADERS = {
    "name",
    "type",
    "source_id",
    "target_id",
    "transaction_date",
    "amount",
}


def _parse_number(series: pd.Series) -> pd.Series:
    cleaned = (
        series.astype(str)
        .str.replace("’", "", regex=False)
        .str.replace("'", "", regex=False)
        .str.replace(" ", "", regex=False)
    )

    comma_decimal = cleaned.str.contains(",", regex=False) & ~cleaned.str.contains(
        ".", regex=False
    )
    cleaned.loc[comma_decimal] = cleaned.loc[comma_decimal].str.replace(
        ",", ".", regex=False
    )
    cleaned.loc[~comma_decimal] = cleaned.loc[~comma_decimal].str.replace(
        ",", "", regex=False
    )
    return pd.to_numeric(cleaned, errors="coerce")


def normalize_transactions(raw: pd.DataFrame) -> pd.DataFrame:
    """Validate and enrich PostFinance-style transaction rows."""
    df = raw.copy()
    df.columns = [str(column).strip().lower() for column in df.columns]

    missing = REQUIRED_HEADERS - set(df.columns)
    if missing:
        raise ValueError(
            f"Missing required CSV columns: {', '.join(sorted(missing))}")

    defaults: dict[str, object] = {
        "source_label": "",
        "target_label": "",
        "value_date": df["transaction_date"],
        "currency": "CHF",
        "status": "settled",
        "exchange_rate": 1.0,
        "base_amount": df["amount"],
        "base_currency": "CHF",
        "description": "",
        "source_file": "uploaded.csv",
    }
    for column, default in defaults.items():
        if column not in df.columns:
            df[column] = default

    text_columns = [
        "name",
        "type",
        "source_id",
        "source_label",
        "target_id",
        "target_label",
        "currency",
        "status",
        "base_currency",
        "description",
        "source_file",
    ]
    for column in text_columns:
        df[column] = df[column].fillna("").astype(str).str.strip()

    df["type"] = df["type"].str.lower()
    allowed_types = {"income", "expense", "transfer"}
    unknown_types = sorted(set(df["type"]) - allowed_types)
    if unknown_types:
        raise ValueError(
            f"Unsupported transaction types: {', '.join(unknown_types)}")

    for column in ("transaction_date", "value_date"):
        parsed = pd.to_datetime(df[column], errors="coerce")
        if parsed.isna().any():
            bad_rows = list((df.index[parsed.isna()] + 2).astype(int))
            raise ValueError(f"Invalid {column} in CSV rows: {bad_rows[:10]}")
        df[column] = parsed.dt.date

    df["amount"] = _parse_number(df["amount"])
    df["base_amount"] = _parse_number(df["base_amount"])
    df["exchange_rate"] = _parse_number(df["exchange_rate"]).fillna(1.0)
    if df[["amount", "base_amount"]].isna().any().any():
        raise ValueError("CSV contains an invalid amount or base_amount.")

    account_ids = {
        value
        for value in pd.concat([df["source_id"], df["target_id"]]).unique()
        if str(value).lower().startswith("account")
    }
    df["is_internal_transfer"] = (
        df["type"].eq("transfer")
        & df["source_id"].isin(account_ids)
        & df["target_id"].isin(account_ids)
    )

    df["direction"] = df["type"].replace({"transfer": "neutral"})
    df["signed_amount"] = np.select(
        [df["type"].eq("income"), df["type"].eq("expense")],
        [df["base_amount"], -df["base_amount"]],
        default=0.0,
    )
    df.loc[df["is_internal_transfer"], "signed_amount"] = 0.0

    df["account_id"] = np.where(
        df["type"].eq("income"), df["target_id"], df["source_id"]
    )
    df["counterparty"] = np.select(
        [df["type"].eq("income"), df["type"].eq("expense")],
        [df["source_label"], df["target_label"]],
        default=df["target_label"],
    )
    fallback_counterparty = np.select(
        [df["type"].eq("income"), df["type"].eq("expense")],
        [df["source_id"], df["target_id"]],
        default=df["target_id"],
    )
    df["counterparty"] = df["counterparty"].where(
        df["counterparty"].ne(""), fallback_counterparty
    )
    df["counterparty_normalized"] = (
        df["counterparty"].str.casefold().str.replace(
            r"[^a-z0-9äöü]+", " ", regex=True).str.strip()
    )

    dedupe_columns = [
        "name",
        "type",
        "source_id",
        "target_id",
        "transaction_date",
        "value_date",
        "base_amount",
        "base_currency",
    ]
    return (
        df.drop_duplicates(subset=dedupe_columns)
        .sort_values(["value_date", "name"])
        .reset_index(drop=True)
    )
