"""Berechnet Netto-Cashflow und Liquiditätspuffer aus den Transaktionen."""

from datetime import date

import pandas as pd


SETTLED_STATUSES = {"settled", "booked", "completed"}


def _settled_transactions(frame: pd.DataFrame) -> pd.DataFrame:
    """Wählt nur definitiv gebuchte Transaktionen aus."""

    if frame.empty:
        return frame.copy()

    statuses = (
        frame["status"]
        .fillna("")
        .astype(str)
        .str.casefold()
    )

    return frame[statuses.isin(SETTLED_STATUSES)].copy()


def calculate_net_cashflow(frame: pd.DataFrame) -> float:
    """
    Berechnet den operativen Netto-Cashflow.

    Einnahmen minus Ausgaben. Transfers zwischen Konten werden nicht
    als Umsatz oder Betriebsausgabe gezählt.
    """

    settled = _settled_transactions(frame)

    if settled.empty:
        return 0.0

    transaction_types = (
        settled["type"]
        .fillna("")
        .astype(str)
        .str.casefold()
    )

    internal_transfers = (
        settled["is_internal_transfer"]
        .fillna(False)
        .astype(bool)
    )

    operating_transactions = settled[
        ~transaction_types.eq("transfer")
        & ~internal_transfers
    ]

    if operating_transactions.empty:
        return 0.0

    net_cashflow = pd.to_numeric(
        operating_transactions["signed_amount"],
        errors="coerce",
    ).fillna(0.0).sum()

    return round(float(net_cashflow), 2)


def calculate_liquidity_buffer(
    frame: pd.DataFrame,
    as_of_date: date,
    history_months: int = 6,
    coverage_months: float = 1.0,
) -> float:
    """
    Berechnet den Liquiditätspuffer aus den typischen monatlichen Ausgaben.

    Standard: Median der letzten sechs vollständigen Monate.
    Transfers zwischen Konten werden nicht berücksichtigt.
    """

    settled = _settled_transactions(frame)

    if settled.empty:
        return 0.0

    transaction_types = (
        settled["type"]
        .fillna("")
        .astype(str)
        .str.casefold()
    )

    internal_transfers = (
        settled["is_internal_transfer"]
        .fillna(False)
        .astype(bool)
    )

    expenses = settled[
        settled["direction"].eq("expense")
        & ~transaction_types.eq("transfer")
        & ~internal_transfers
    ].copy()

    if expenses.empty:
        return 0.0

    expenses["base_amount"] = pd.to_numeric(
        expenses["base_amount"],
        errors="coerce",
    )

    expenses["value_date"] = pd.to_datetime(
        expenses["value_date"],
        errors="coerce",
    )

    expenses = expenses.dropna(
        subset=["base_amount", "value_date"]
    )

    expenses = expenses[
        expenses["base_amount"] > 0
    ]

    if expenses.empty:
        return 0.0

    expenses["month"] = expenses["value_date"].dt.to_period("M")

    monthly_expenses = (
        expenses.groupby("month")["base_amount"]
        .sum()
        .sort_index()
    )

    current_month = pd.Period(as_of_date, freq="M")

    complete_months = monthly_expenses[
        monthly_expenses.index < current_month
    ]

    history = complete_months.tail(history_months)

    if history.empty:
        history = monthly_expenses.tail(history_months)

    if history.empty:
        return 0.0

    typical_month = float(history.median())
    calculated_buffer = typical_month * coverage_months

    return round(calculated_buffer / 100.0) * 100.0
