"""Prüft die Qualität der Prognose mit historischen Zeitfenstern."""

from __future__ import annotations

from datetime import date, timedelta

import numpy as np
import pandas as pd

from app.config import Settings
from app.schemas import (
    BacktestFold,
    ModelQualityResponse,
)
from app.services.account_scope import (
    AccountScope,
    select_account_scope,
)
from app.services.forecast import (
    build_probabilistic_forecast,
)
from app.services.recurring import (
    detect_recurring_patterns,
)


def _pinball_loss(
    actual: np.ndarray,
    predicted: np.ndarray,
    quantile: float,
) -> float:
    """Berechnet den Fehler einer Quantil-Prognose."""

    error = actual - predicted

    return float(
        np.mean(
            np.maximum(
                quantile * error,
                (quantile - 1) * error,
            )
        )
    )


def rolling_backtest(
    frame: pd.DataFrame,
    settings: Settings,
    account_scope: AccountScope = "business",
    horizon_days: int = 30,
    minimum_history_days: int = 180,
    step_days: int = 30,
    maximum_folds: int = 4,
    simulations: int = 300,
) -> ModelQualityResponse:
    """Testet die Prognose nur mit damals bekannten Daten."""

    scoped_frame = select_account_scope(
        frame=frame,
        settings=settings,
        scope=account_scope,
    )

    first_date = min(
        scoped_frame["value_date"]
    )
    last_date = max(
        scoped_frame["value_date"]
    )

    first_cutoff = (
        first_date
        + timedelta(
            days=minimum_history_days
        )
    )
    last_cutoff = (
        last_date
        - timedelta(
            days=horizon_days
        )
    )

    if first_cutoff > last_cutoff:
        return ModelQualityResponse(
            account_scope=account_scope,
            folds=[],
            mean_mae_p50=0.0,
            mean_pinball_p10=0.0,
            mean_pinball_p90=0.0,
            mean_interval_coverage=0.0,
        )

    cutoffs: list[date] = []
    cutoff_date = first_cutoff

    while cutoff_date <= last_cutoff:
        cutoffs.append(cutoff_date)
        cutoff_date += timedelta(
            days=step_days
        )

    cutoffs = cutoffs[-maximum_folds:]
    folds: list[BacktestFold] = []

    for fold_index, cutoff_date in enumerate(
        cutoffs
    ):
        training_frame = scoped_frame[
            scoped_frame[
                "value_date"
            ].le(cutoff_date)
        ].copy()

        patterns = detect_recurring_patterns(
            training_frame
        )

        forecast = build_probabilistic_forecast(
            frame=training_frame,
            patterns=patterns,
            as_of_date=cutoff_date,
            horizon_days=horizon_days,
            current_balance=0.0,
            simulations=simulations,
            random_seed=(
                settings.forecast_random_seed
                + fold_index
            ),
        )

        future_frame = scoped_frame[
            scoped_frame[
                "value_date"
            ].gt(cutoff_date)
            & scoped_frame[
                "value_date"
            ].le(
                cutoff_date
                + timedelta(
                    days=horizon_days
                )
            )
        ].copy()

        future_frame[
            "value_date_timestamp"
        ] = pd.to_datetime(
            future_frame[
                "value_date"
            ]
        )

        forecast_dates = pd.date_range(
            cutoff_date
            + timedelta(days=1),
            cutoff_date
            + timedelta(
                days=horizon_days
            ),
            freq="D",
        )

        actual_daily = (
            future_frame
            .groupby(
                "value_date_timestamp"
            )["signed_amount"]
            .sum()
            .reindex(
                forecast_dates,
                fill_value=0.0,
            )
            .to_numpy(
                dtype=float
            )
        )

        actual_balance = np.cumsum(
            actual_daily
        )

        p10 = np.asarray(
            [
                point.p10
                for point in forecast.points
            ],
            dtype=float,
        )
        p50 = np.asarray(
            [
                point.p50
                for point in forecast.points
            ],
            dtype=float,
        )
        p90 = np.asarray(
            [
                point.p90
                for point in forecast.points
            ],
            dtype=float,
        )

        mae_p50 = float(
            np.mean(
                np.abs(
                    actual_balance - p50
                )
            )
        )

        interval_coverage = float(
            np.mean(
                (
                    actual_balance >= p10
                )
                & (
                    actual_balance <= p90
                )
            )
        )

        folds.append(
            BacktestFold(
                cutoff_date=cutoff_date,
                horizon_days=horizon_days,
                mae_p50=round(
                    mae_p50,
                    2,
                ),
                pinball_p10=round(
                    _pinball_loss(
                        actual=actual_balance,
                        predicted=p10,
                        quantile=0.10,
                    ),
                    2,
                ),
                pinball_p90=round(
                    _pinball_loss(
                        actual=actual_balance,
                        predicted=p90,
                        quantile=0.90,
                    ),
                    2,
                ),
                interval_coverage=round(
                    interval_coverage,
                    3,
                ),
            )
        )

    return ModelQualityResponse(
        account_scope=account_scope,
        folds=folds,
        mean_mae_p50=round(
            float(
                np.mean(
                    [
                        fold.mae_p50
                        for fold in folds
                    ]
                )
            ),
            2,
        ),
        mean_pinball_p10=round(
            float(
                np.mean(
                    [
                        fold.pinball_p10
                        for fold in folds
                    ]
                )
            ),
            2,
        ),
        mean_pinball_p90=round(
            float(
                np.mean(
                    [
                        fold.pinball_p90
                        for fold in folds
                    ]
                )
            ),
            2,
        ),
        mean_interval_coverage=round(
            float(
                np.mean(
                    [
                        fold.interval_coverage
                        for fold in folds
                    ]
                )
            ),
            3,
        ),
    )
