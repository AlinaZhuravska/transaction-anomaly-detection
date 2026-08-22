"""Berechnet die Liquiditätsprognose für 30, 60 oder 90 Tage.

Der Forecast kombiniert wiederkehrende Zahlungen mit historischen
nicht wiederkehrenden Cashflows und Monte-Carlo-Simulationen.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

from app.schemas import (
    ForecastEvent,
    ForecastModelInfo,
    ForecastPoint,
)
from app.services.recurring import RecurringPattern


SETTLED_STATUSES = {
    "settled",
    "booked",
    "completed",
}


@dataclass(frozen=True)
class ForecastScenario:
    """Beschreibt ein Was-wäre-wenn-Szenario."""

    income_counterparty: str
    payment_date: date
    payment_amount: float
    postpone_counterparty: str | None = None
    postpone_days: int = 0


@dataclass(frozen=True)
class ForecastResult:
    """Enthält Prognosepunkte, Ereignisse und Modellinformationen."""

    points: list[ForecastPoint]
    events: list[ForecastEvent]
    model_info: ForecastModelInfo | None = None


def _add_months(value: date, months: int) -> date:
    """Verschiebt ein Datum um eine Anzahl Kalendermonate."""

    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(
        value.day,
        calendar.monthrange(year, month)[1],
    )

    return date(year, month, day)


def _next_occurrence(
    value: date,
    pattern: RecurringPattern,
) -> date:
    """Berechnet das nächste erwartete Zahlungsdatum."""

    if pattern.frequency == "weekly":
        return value + timedelta(days=7)

    if pattern.frequency == "monthly":
        return _add_months(value, 1)

    if pattern.frequency == "quarterly":
        return _add_months(value, 3)

    if pattern.frequency == "yearly":
        return _add_months(value, 12)

    return value + timedelta(
        days=pattern.median_interval_days
    )


def _event_amount(
    pattern: RecurringPattern,
    variant: str,
) -> float:
    """Berechnet einen Betrag für p10, p50 oder p90."""

    amount = pattern.median_amount
    uncertainty = pattern.amount_mad

    if variant == "p10":
        if pattern.direction == "income":
            amount -= uncertainty
        else:
            amount += uncertainty

    elif variant == "p90":
        if pattern.direction == "income":
            amount += uncertainty
        else:
            amount -= uncertainty

    signed_amount = (
        amount
        if pattern.direction == "income"
        else -amount
    )

    return round(signed_amount, 2)


def _first_event_date(
    pattern: RecurringPattern,
    as_of_date: date,
    variant: str,
    scenario: ForecastScenario | None,
) -> date:
    """Berechnet das erste zukünftige Datum eines Musters."""

    scenario_matches = (
        scenario is not None
        and pattern.direction == "income"
        and pattern.counterparty.casefold()
        == scenario.income_counterparty.casefold()
    )

    if scenario_matches and scenario is not None:
        return scenario.payment_date

    expected = _next_occurrence(
        pattern.last_date,
        pattern,
    )

    # Ein erwarteter Eingang ist bereits ausgeblieben.
    if (
        expected <= as_of_date
        and pattern.direction == "income"
    ):
        delays = {
            "p10": 14,
            "p50": 7,
            "p90": 1,
        }

        return as_of_date + timedelta(
            days=delays[variant]
        )

    # Eine Ausgabe ist möglicherweise gerade fällig.
    if (
        pattern.direction == "expense"
        and expected <= as_of_date
        and expected + timedelta(
            days=pattern.tolerance_days
        ) > as_of_date
    ):
        return as_of_date + timedelta(days=1)

    while expected <= as_of_date:
        expected = _next_occurrence(
            expected,
            pattern,
        )

    if variant == "p10":
        offset = (
            pattern.tolerance_days
            if pattern.direction == "income"
            else 0
        )

    elif variant == "p90":
        offset = (
            -pattern.tolerance_days
            if pattern.direction == "income"
            else pattern.tolerance_days
        )

    else:
        offset = 0

    expected += timedelta(days=offset)

    return max(
        expected,
        as_of_date + timedelta(days=1),
    )


def _events_for_variant(
    patterns: list[RecurringPattern],
    as_of_date: date,
    horizon_days: int,
    variant: str,
    scenario: ForecastScenario | None,
) -> list[tuple[date, float, RecurringPattern]]:
    """Erstellt zukünftige Ereignisse für eine Prognosevariante."""

    end_date = as_of_date + timedelta(
        days=horizon_days
    )

    events: list[
        tuple[date, float, RecurringPattern]
    ] = []

    for pattern in patterns:
        event_date = _first_event_date(
            pattern=pattern,
            as_of_date=as_of_date,
            variant=variant,
            scenario=scenario,
        )

        first_event = True

        while event_date <= end_date:
            amount = _event_amount(
                pattern,
                variant,
            )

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
                event_date += timedelta(
                    days=scenario.postpone_days
                )

            if event_date <= end_date:
                events.append(
                    (
                        event_date,
                        amount,
                        pattern,
                    )
                )

            event_date = _next_occurrence(
                event_date,
                pattern,
            )
            first_event = False

    return sorted(
        events,
        key=lambda item: item[0],
    )


def _balance_path(
    events: list[
        tuple[date, float, RecurringPattern]
    ],
    as_of_date: date,
    horizon_days: int,
    current_balance: float,
) -> dict[date, float]:
    """Berechnet aus den Ereignissen einen täglichen Kontostand."""

    totals: dict[date, float] = {}

    for event_date, amount, _ in events:
        totals[event_date] = (
            totals.get(event_date, 0.0)
            + amount
        )

    balance = current_balance
    path: dict[date, float] = {}

    for day in range(1, horizon_days + 1):
        current_date = (
            as_of_date + timedelta(days=day)
        )

        balance += totals.get(
            current_date,
            0.0,
        )

        path[current_date] = round(
            balance,
            2,
        )

    return path


def build_forecast(
    patterns: list[RecurringPattern],
    as_of_date: date,
    horizon_days: int,
    current_balance: float,
    scenario: ForecastScenario | None = None,
) -> ForecastResult:
    """Erstellt einen deterministischen Basis-Forecast.

    Dieser Forecast wird weiterhin für sichtbare Ereignisse
    und für nachvollziehbare Szenarien verwendet.
    """

    event_sets = {
        variant: _events_for_variant(
            patterns=patterns,
            as_of_date=as_of_date,
            horizon_days=horizon_days,
            variant=variant,
            scenario=scenario,
        )
        for variant in (
            "p10",
            "p50",
            "p90",
        )
    }

    paths = {
        variant: _balance_path(
            events=events,
            as_of_date=as_of_date,
            horizon_days=horizon_days,
            current_balance=current_balance,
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
        for event_date, amount, pattern
        in event_sets["p50"]
    ]

    return ForecastResult(
        points=points,
        events=p50_events,
    )


def earliest_shortfall(
    points: list[ForecastPoint],
    liquidity_buffer: float,
) -> date | None:
    """Findet den ersten Tag unter dem Liquiditätspuffer."""

    return next(
        (
            point.date
            for point in points
            if point.p10 < liquidity_buffer
        ),
        None,
    )


def minimum_p10(
    points: list[ForecastPoint],
) -> float:
    """Liefert den niedrigsten pessimistischen Wert."""

    return min(
        (
            point.p10
            for point in points
        ),
        default=0.0,
    )


def _matching_history(
    frame: pd.DataFrame,
    pattern: RecurringPattern,
) -> pd.DataFrame:
    """Sucht historische Transaktionen für ein Muster."""

    return frame[
        frame["counterparty_normalized"].eq(
            pattern.counterparty_normalized
        )
        & frame["direction"].eq(
            pattern.direction
        )
        & frame["account_id"]
        .astype(str)
        .eq(pattern.account_id)
    ].sort_values("value_date")


def _sample_amount(
    values: np.ndarray,
    fallback: float,
    rng: np.random.Generator,
) -> float:
    """Wählt einen robusten historischen Betrag."""

    if len(values) == 0:
        return fallback

    median = float(
        np.median(values)
    )

    mad = float(
        np.median(
            np.abs(values - median)
        )
    )

    sampled = float(
        rng.choice(values)
    )

    if mad > 0:
        sampled = float(
            np.clip(
                sampled,
                median - 3 * mad,
                median + 3 * mad,
            )
        )

    return max(
        0.0,
        sampled,
    )


def _sample_jitter(
    dates: list[date],
    pattern: RecurringPattern,
    rng: np.random.Generator,
) -> int:
    """Simuliert historische Abweichungen des Zahlungsdatums."""

    if len(dates) < 2:
        return 0

    intervals = np.array(
        [
            (current - previous).days
            for previous, current in zip(
                dates[:-1],
                dates[1:],
            )
        ],
        dtype=int,
    )

    deviations = (
        intervals
        - pattern.median_interval_days
    )

    sampled = int(
        rng.choice(deviations)
    )

    return int(
        np.clip(
            sampled,
            -pattern.tolerance_days,
            pattern.tolerance_days,
        )
    )


def _residual_daily_history(
    frame: pd.DataFrame,
    patterns: list[RecurringPattern],
    as_of_date: date,
) -> pd.Series:
    """Erstellt eine Zeitreihe nicht wiederkehrender Cashflows."""

    pattern_keys = {
        (
            pattern.counterparty_normalized,
            pattern.direction,
            pattern.account_id,
        )
        for pattern in patterns
    }

    transaction_keys = zip(
        frame[
            "counterparty_normalized"
        ].astype(str),
        frame["direction"].astype(str),
        frame["account_id"].astype(str),
    )

    recurring_mask = pd.Series(
        [
            key in pattern_keys
            for key in transaction_keys
        ],
        index=frame.index,
    )

    residual = frame[
        frame["direction"].isin(
            [
                "income",
                "expense",
            ]
        )
        & ~frame["is_internal_transfer"]
        & ~frame["type"].eq("transfer")
        & ~recurring_mask
        & frame["status"]
        .str.casefold()
        .isin(SETTLED_STATUSES)
        & frame["value_date"].le(as_of_date)
    ].copy()

    history_start = min(
        frame["value_date"]
    )

    full_index = pd.date_range(
        history_start,
        as_of_date,
        freq="D",
    )

    if residual.empty:
        return pd.Series(
            0.0,
            index=full_index,
        )

    residual["value_date_ts"] = pd.to_datetime(
        residual["value_date"]
    )

    daily = residual.groupby(
        "value_date_ts"
    )["signed_amount"].sum()

    return daily.reindex(
        full_index,
        fill_value=0.0,
    ).astype(float)


def _sample_residual_path(
    history: pd.Series,
    horizon_days: int,
    rng: np.random.Generator,
    block_days: int = 7,
) -> np.ndarray:
    """Simuliert nicht wiederkehrende Zahlungen in Wochenblöcken."""

    values = history.to_numpy(
        dtype=float
    )

    if (
        len(values) == 0
        or np.allclose(values, 0)
    ):
        return np.zeros(
            horizon_days,
            dtype=float,
        )

    block_days = min(
        block_days,
        len(values),
    )

    starts = np.arange(
        0,
        len(values) - block_days + 1,
    )

    # Neuere Wochen erhalten ein höheres Gewicht.
    age = starts.max() - starts
    weights = np.exp(
        -age / 90.0
    )
    weights = (
        weights
        / weights.sum()
    )

    sampled: list[float] = []

    while len(sampled) < horizon_days:
        start = int(
            rng.choice(
                starts,
                p=weights,
            )
        )

        sampled.extend(
            values[
                start: start + block_days
            ].tolist()
        )

    return np.asarray(
        sampled[:horizon_days],
        dtype=float,
    )


def _add_pattern_events(
    daily: np.ndarray,
    frame: pd.DataFrame,
    patterns: list[RecurringPattern],
    as_of_date: date,
    scenario: ForecastScenario | None,
    rng: np.random.Generator,
) -> None:
    """Fügt wiederkehrende Zahlungen zu einer Simulation hinzu."""

    end_date = (
        as_of_date
        + timedelta(days=len(daily))
    )

    scenario_used = False

    for pattern in patterns:
        history = _matching_history(
            frame,
            pattern,
        )

        amounts = history[
            "base_amount"
        ].astype(float).to_numpy()

        historical_dates = sorted(
            set(
                history[
                    "value_date"
                ].tolist()
            )
        )

        event_date = (
            pattern.next_expected_date
        )

        first_event = True

        scenario_matches = (
            scenario is not None
            and pattern.direction == "income"
            and pattern.counterparty.casefold()
            == scenario.income_counterparty.casefold()
        )

        if (
            scenario_matches
            and scenario is not None
        ):
            event_date = scenario.payment_date
            scenario_used = True

        elif (
            event_date <= as_of_date
            and pattern.direction == "income"
        ):
            overdue_days = (
                as_of_date - event_date
            ).days

            arrival_probability = np.clip(
                (
                    pattern.confidence
                    / 100.0
                    - overdue_days
                    / max(
                        30.0,
                        2
                        * pattern.median_interval_days,
                    )
                ),
                0.20,
                0.95,
            )

            if (
                rng.random()
                <= arrival_probability
            ):
                remaining_delay = int(
                    rng.integers(
                        1,
                        max(
                            2,
                            2
                            * pattern.tolerance_days
                            + 1,
                        ),
                    )
                )

                event_date = (
                    as_of_date
                    + timedelta(
                        days=remaining_delay
                    )
                )

            else:
                event_date = _next_occurrence(
                    event_date,
                    pattern,
                )

        while (
            event_date
            + timedelta(
                days=pattern.tolerance_days
            )
            <= as_of_date
        ):
            event_date = _next_occurrence(
                event_date,
                pattern,
            )

        while event_date <= end_date:
            if (
                scenario_matches
                and first_event
                and scenario is not None
            ):
                amount = (
                    scenario.payment_amount
                )
                simulated_date = event_date

            else:
                amount = _sample_amount(
                    values=amounts,
                    fallback=pattern.median_amount,
                    rng=rng,
                )

                jitter = _sample_jitter(
                    dates=historical_dates,
                    pattern=pattern,
                    rng=rng,
                )

                simulated_date = (
                    event_date
                    + timedelta(days=jitter)
                )

            if (
                scenario is not None
                and first_event
                and pattern.direction
                == "expense"
                and scenario.postpone_counterparty
                and pattern.counterparty.casefold()
                == scenario
                .postpone_counterparty
                .casefold()
            ):
                simulated_date += timedelta(
                    days=scenario.postpone_days
                )

            simulated_date = max(
                simulated_date,
                as_of_date
                + timedelta(days=1),
            )

            offset = (
                simulated_date
                - as_of_date
            ).days - 1

            if 0 <= offset < len(daily):
                amount_sign = (
                    1
                    if pattern.direction
                    == "income"
                    else -1
                )

                daily[offset] += (
                    amount_sign
                    * amount
                )

            event_date = _next_occurrence(
                event_date,
                pattern,
            )

            first_event = False

    # Wenn das Szenario kein bekanntes Muster verwendet,
    # wird der Eingang als neues Ereignis ergänzt.
    if (
        scenario is not None
        and not scenario_used
    ):
        offset = (
            scenario.payment_date
            - as_of_date
        ).days - 1

        if 0 <= offset < len(daily):
            daily[offset] += (
                scenario.payment_amount
            )


def build_probabilistic_forecast(
    frame: pd.DataFrame,
    patterns: list[RecurringPattern],
    as_of_date: date,
    horizon_days: int,
    current_balance: float,
    scenario: ForecastScenario | None = None,
    simulations: int = 1_000,
    random_seed: int = 42,
) -> ForecastResult:
    """Berechnet p10, p50 und p90 mit Monte-Carlo-Simulationen."""

    if simulations < 100:
        raise ValueError(
            "Für die Prognose sind mindestens "
            "100 Simulationen erforderlich."
        )

    settled = frame[
        frame["status"]
        .str.casefold()
        .isin(SETTLED_STATUSES)
        & frame["value_date"].le(
            as_of_date
        )
    ].copy()

    residual_history = (
        _residual_daily_history(
            frame=settled,
            patterns=patterns,
            as_of_date=as_of_date,
        )
    )

    rng = np.random.default_rng(
        random_seed
    )

    paths = np.empty(
        (
            simulations,
            horizon_days,
        ),
        dtype=float,
    )

    for simulation_index in range(
        simulations
    ):
        daily = _sample_residual_path(
            history=residual_history,
            horizon_days=horizon_days,
            rng=rng,
        )

        _add_pattern_events(
            daily=daily,
            frame=settled,
            patterns=patterns,
            as_of_date=as_of_date,
            scenario=scenario,
            rng=rng,
        )

        paths[simulation_index] = (
            current_balance
            + np.cumsum(daily)
        )

    quantiles = np.quantile(
        paths,
        [
            0.10,
            0.50,
            0.90,
        ],
        axis=0,
    )

    points = [
        ForecastPoint(
            date=(
                as_of_date
                + timedelta(
                    days=offset + 1
                )
            ),
            p10=round(
                float(
                    quantiles[0, offset]
                ),
                2,
            ),
            p50=round(
                float(
                    quantiles[1, offset]
                ),
                2,
            ),
            p90=round(
                float(
                    quantiles[2, offset]
                ),
                2,
            ),
        )
        for offset in range(
            horizon_days
        )
    ]

    # Der deterministische Forecast liefert
    # verständliche Ereignisse für das Frontend.
    deterministic = build_forecast(
        patterns=patterns,
        as_of_date=as_of_date,
        horizon_days=horizon_days,
        current_balance=current_balance,
        scenario=scenario,
    )

    history_days = (
        (
            max(settled["value_date"])
            - min(settled["value_date"])
        ).days
        + 1
        if not settled.empty
        else 0
    )

    model_info = ForecastModelInfo(
        name=(
            "Hybrid recurring-events "
            "+ weekly block bootstrap"
        ),
        version="2.0",
        simulations=simulations,
        training_rows=len(settled),
        history_days=history_days,
        random_seed=random_seed,
    )

    return ForecastResult(
        points=points,
        events=deterministic.events,
        model_info=model_info,
    )
