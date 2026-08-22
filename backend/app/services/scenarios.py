"""Berechnet Was-wäre-wenn-Szenarien.

Das Szenario verwendet denselben probabilistischen Forecast wie das
Dashboard und analysiert nur den ausgewählten Kontobereich.
"""

from __future__ import annotations

from datetime import timedelta

import pandas as pd

from app.config import get_settings
from app.schemas import (
    ScenarioRequest,
    ScenarioResponse,
)
from app.services.account_scope import (
    select_account_scope,
)
from app.services.decisions import format_chf
from app.services.forecast import (
    ForecastScenario,
    build_probabilistic_forecast,
    minimum_p10,
)
from app.services.loader import infer_as_of_date
from app.services.metrics import (
    calculate_liquidity_buffer,
)
from app.services.recurring import (
    detect_recurring_patterns,
)


def simulate_scenario(
    frame: pd.DataFrame,
    request: ScenarioRequest,
) -> ScenarioResponse:
    """Vergleicht die ursprüngliche Prognose mit einem neuen Szenario."""

    settings = get_settings()

    # Account1 = private, Account3 = business.
    scoped_frame = select_account_scope(
        frame=frame,
        settings=settings,
        scope=request.account_scope,
    )

    as_of_date = (
        request.as_of_date
        or infer_as_of_date(scoped_frame)
    )

    patterns = detect_recurring_patterns(
        scoped_frame
    )

    # Das Guthaben wird vom Benutzer eingegeben.
    # Ohne Eingabe wird CHF 0 verwendet.
    current_balance = (
        request.current_balance
        if request.current_balance is not None
        else 0.0
    )

    # Der Puffer kann vom Benutzer eingegeben werden.
    # Ohne Eingabe wird er aus den Geschäftsausgaben berechnet.
    liquidity_buffer = (
        request.liquidity_buffer
        if request.liquidity_buffer is not None
        else calculate_liquidity_buffer(
            frame=scoped_frame,
            as_of_date=as_of_date,
            history_months=(
                settings.buffer_history_months
            ),
            coverage_months=(
                settings.buffer_coverage_months
            ),
        )
    )

    # Ursprüngliche probabilistische Prognose.
    original = build_probabilistic_forecast(
        frame=scoped_frame,
        patterns=patterns,
        as_of_date=as_of_date,
        horizon_days=request.horizon_days,
        current_balance=current_balance,
        simulations=settings.forecast_simulations,
        random_seed=settings.forecast_random_seed,
    )

    scenario = ForecastScenario(
        income_counterparty=(
            request.income_counterparty
        ),
        payment_date=(
            as_of_date
            + timedelta(
                days=request.payment_delay_days
            )
        ),
        payment_amount=request.payment_amount,
        postpone_counterparty=(
            request.postpone_counterparty
        ),
        postpone_days=request.postpone_days,
    )

    # Neue Prognose mit den geänderten Annahmen.
    changed = build_probabilistic_forecast(
        frame=scoped_frame,
        patterns=patterns,
        as_of_date=as_of_date,
        horizon_days=request.horizon_days,
        current_balance=current_balance,
        scenario=scenario,
        simulations=settings.forecast_simulations,

        # Gleicher Seed ermöglicht einen fairen Vergleich:
        # Nur das Szenario verändert sich.
        random_seed=settings.forecast_random_seed,
    )

    original_minimum = minimum_p10(
        original.points
    )

    scenario_minimum = minimum_p10(
        changed.points
    )

    buffer_protected = (
        scenario_minimum
        >= liquidity_buffer
    )

    decision_status = (
        "Risiko reduziert"
        if buffer_protected
        else "Hohe Priorität"
    )

    result_text = (
        "Der Liquiditätspuffer wird nicht unterschritten."
        if buffer_protected
        else "Der Liquiditätspuffer bleibt gefährdet."
    )

    summary = (
        f"Wenn {request.income_counterparty} in "
        f"{request.payment_delay_days} Tagen "
        f"{format_chf(request.payment_amount)} bezahlt, "
        "liegt der pessimistische Mindestbestand bei "
        f"{format_chf(scenario_minimum)}. "
        f"{result_text}"
    )

    return ScenarioResponse(
        original_forecast=original.points,
        scenario_forecast=changed.points,
        scenario_events=changed.events,
        original_minimum_balance=original_minimum,
        scenario_minimum_balance=scenario_minimum,
        liquidity_buffer=liquidity_buffer,
        buffer_protected=buffer_protected,
        summary=summary,
        decision_status=decision_status,
    )
