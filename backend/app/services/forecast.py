"""Diese Datei berechnet die mögliche Entwicklung der Liquidität für 30, 60 oder 90 Tage."""
from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

from app.schemas import ForecastEvent, ForecastPoint
from app.services.recurring import RecurringPattern


@dataclass(frozen=True)
class ForecastScenario:
    income_counterparty: str
    payment_date: date
    payment_amount: float
    postpone_counterparty: str | None = None
    postpone_days: int = 0


@dataclass(frozen=True)
class ForecastResult:
    points: list[ForecastPoint]
    events: list[ForecastEvent]


def _add_months(value: date, months: int) -> date:
    """Move a date by calendar months while keeping a valid day of month."""
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def _next_occurrence(value: date, pattern: RecurringPattern) -> date:
    if pattern.frequency == "weekly":
        return value + timedelta(days=7)
    if pattern.frequency == "monthly":
        return _add_months(value, 1)
    if pattern.frequency == "quarterly":
        return _add_months(value, 3)
    if pattern.frequency == "yearly":
        return _add_months(value, 12)
    return value + timedelta(days=pattern.median_interval_days)


def _event_amount(pattern: RecurringPattern, variant: str) -> float:
    amount = pattern.median_amount
    uncertainty = pattern.amount_mad

    if variant == "p10":
        amount = amount - uncertainty if pattern.direction == "income" else amount + uncertainty
    elif variant == "p90":
        amount = amount + uncertainty if pattern.direction == "income" else amount - uncertainty

    signed_amount = amount if pattern.direction == "income" else -amount
    return round(signed_amount, 2)


def _first_event_date(
    pattern: RecurringPattern,
    as_of_date: date,
    variant: str,
    scenario: ForecastScenario | None,
) -> date:
    scenario_matches = (
        scenario is not None
        and pattern.direction == "income"
        and pattern.counterparty.casefold() == scenario.income_counterparty.casefold()
    )
    if scenario_matches:
        return scenario.payment_date

    expected = _next_occurrence(pattern.last_date, pattern)
    if expected <= as_of_date and pattern.direction == "income":
        delays = {"p10": 14, "p50": 7, "p90": 1}
        return as_of_date + timedelta(days=delays[variant])

    while expected <= as_of_date:
        expected = _next_occurrence(expected, pattern)

    if variant == "p10":
        # The downside assumes late income, while contractual expenses remain
        # on their expected due date. This keeps the risk story auditable.
        offset = pattern.tolerance_days if pattern.direction == "income" else 0
    elif variant == "p90":
        offset = -pattern.tolerance_days if pattern.direction == "income" else pattern.tolerance_days
    else:
        offset = 0
    expected += timedelta(days=offset)
    return max(expected, as_of_date + timedelta(days=1))


def _events_for_variant(
    patterns: list[RecurringPattern],
    as_of_date: date,
    horizon_days: int,
    variant: str,
    scenario: ForecastScenario | None,
) -> list[tuple[date, float, RecurringPattern]]:
    end_date = as_of_date + timedelta(days=horizon_days)
    events: list[tuple[date, float, RecurringPattern]] = []

    for pattern in patterns:
        event_date = _first_event_date(pattern, as_of_date, variant, scenario)
        first_event = True
        while event_date <= end_date:
            amount = _event_amount(pattern, variant)
            if (
                scenario is not None
                and first_event
                and pattern.direction == "income"
                and pattern.counterparty.casefold()
                == scenario.income_counterparty.casefold()
            ):
                amount = scenario.payment_amount

            if (
                scenario is not None
                and first_event
                and pattern.direction == "expense"
                and scenario.postpone_counterparty
                and pattern.counterparty.casefold()
                == scenario.postpone_counterparty.casefold()
            ):
                event_date += timedelta(days=scenario.postpone_days)

            if event_date <= end_date:
                events.append((event_date, amount, pattern))
            event_date = _next_occurrence(event_date, pattern)
            first_event = False

    return sorted(events, key=lambda item: item[0])


def _balance_path(
    events: list[tuple[date, float, RecurringPattern]],
    as_of_date: date,
    horizon_days: int,
    current_balance: float,
) -> dict[date, float]:
    totals: dict[date, float] = {}
    for event_date, amount, _ in events:
        totals[event_date] = totals.get(event_date, 0.0) + amount

    balance = current_balance
    path: dict[date, float] = {}
    for day in range(1, horizon_days + 1):
        current_date = as_of_date + timedelta(days=day)
        balance += totals.get(current_date, 0.0)
        path[current_date] = round(balance, 2)
    return path


def build_forecast(
    patterns: list[RecurringPattern],
    as_of_date: date,
    horizon_days: int,
    current_balance: float,
    scenario: ForecastScenario | None = None,
) -> ForecastResult:
    event_sets = {
        variant: _events_for_variant(
            patterns, as_of_date, horizon_days, variant, scenario
        )
        for variant in ("p10", "p50", "p90")
    }
    paths = {
        variant: _balance_path(
            events, as_of_date, horizon_days, current_balance
        )
        for variant, events in event_sets.items()
    }

    points: list[ForecastPoint] = []
    for current_date in paths["p50"]:
        ordered = sorted(
            [
                paths["p10"][current_date],
                paths["p50"][current_date],
                paths["p90"][current_date],
            ]
        )
        points.append(
            ForecastPoint(
                date=current_date,
                p10=ordered[0],
                p50=ordered[1],
                p90=ordered[2],
            )
        )

    p50_events = [
        ForecastEvent(
            date=event_date,
            label=pattern.counterparty,
            counterparty=pattern.counterparty,
            amount=amount,
            direction=pattern.direction,
            confidence=pattern.confidence,
        )
        for event_date, amount, pattern in event_sets["p50"]
    ]
    return ForecastResult(points=points, events=p50_events)


def earliest_shortfall(
    points: list[ForecastPoint], liquidity_buffer: float
) -> date | None:
    return next((point.date for point in points if point.p10 < liquidity_buffer), None)


def minimum_p10(points: list[ForecastPoint]) -> float:
    return min((point.p10 for point in points), default=0.0)
