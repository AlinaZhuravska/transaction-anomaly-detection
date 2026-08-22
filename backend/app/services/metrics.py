"""Berechnet Netto-Cashflow und Liquiditätspuffer aus den Transaktionen."""

from datetime import date

import pandas as pd


SETTLED_STATUSES = {"settled", "booked", "completed"}


def calculate_net_cashflow(frame: pd.DataFrame) -> float:
    """Einnahmen minus Ausgaben; interne Transfers sind neutral."""

    settled = frame[
        frame["status"].str.casefold().isin(SETTLED_STATUSES)
    ]

    return round(float(settled["signed_amount"].sum()), 2)


def calculate_liquidity_buffer(
    frame: pd.DataFrame,
    as_of_date: date,
    history_months: int = 6,
    coverage_months: float = 1.0,
) -> float:
    """Berechnet den Puffer aus den typischen monatlichen Ausgaben."""

    expenses = frame[
        frame["direction"].eq("expense")
        & ~frame["is_internal_transfer"]
        & frame["status"].str.casefold().isin(SETTLED_STATUSES)
    ].copy()

    if expenses.empty:
        return 0.0

    expenses["month"] = pd.to_datetime(
        expenses["value_date"]
    ).dt.to_period("M")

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

    typical_month = float(history.median())
    calculated_buffer = typical_month * coverage_months

    return round(calculated_buffer / 100.0) * 100.0
