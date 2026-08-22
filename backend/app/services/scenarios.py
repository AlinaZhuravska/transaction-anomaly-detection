"""Diese Datei berechnet Was-wäre-wenn-Szenarien und vergleicht sie mit der ursprünglichen Prognose."""
from __future__ import annotations

from datetime import timedelta

import pandas as pd

from app.schemas import ScenarioRequest, ScenarioResponse
from app.services.decisions import format_chf
from app.services.forecast import (
    ForecastScenario,
    build_forecast,
    minimum_p10,
)
from app.services.loader import infer_as_of_date
from app.services.recurring import detect_recurring_patterns


def simulate_scenario(
    frame: pd.DataFrame,
    request: ScenarioRequest,
) -> ScenarioResponse:
    as_of_date = request.as_of_date or infer_as_of_date(frame)
    patterns = detect_recurring_patterns(frame)

    original = build_forecast(
        patterns=patterns,
        as_of_date=as_of_date,
        horizon_days=request.horizon_days,
        current_balance=request.current_balance,
    )
    scenario = ForecastScenario(
        income_counterparty=request.income_counterparty,
        payment_date=as_of_date + timedelta(days=request.payment_delay_days),
        payment_amount=request.payment_amount,
        postpone_counterparty=request.postpone_counterparty,
        postpone_days=request.postpone_days,
    )
    changed = build_forecast(
        patterns=patterns,
        as_of_date=as_of_date,
        horizon_days=request.horizon_days,
        current_balance=request.current_balance,
        scenario=scenario,
    )

    original_minimum = minimum_p10(original.points)
    scenario_minimum = minimum_p10(changed.points)
    protected = scenario_minimum >= request.liquidity_buffer
    status = "Risiko reduziert" if protected else "Hohe Priorität"
    result_text = (
        "Der Liquiditätspuffer wird nicht unterschritten."
        if protected
        else "Der Liquiditätspuffer bleibt gefährdet."
    )
    summary = (
        f"Wenn {request.income_counterparty} in {request.payment_delay_days} Tagen "
        f"{format_chf(request.payment_amount)} bezahlt, liegt der pessimistische "
        f"Mindestbestand bei {format_chf(scenario_minimum)}. {result_text}"
    )

    return ScenarioResponse(
        original_forecast=original.points,
        scenario_forecast=changed.points,
        scenario_events=changed.events,
        original_minimum_balance=original_minimum,
        scenario_minimum_balance=scenario_minimum,
        liquidity_buffer=request.liquidity_buffer,
        buffer_protected=protected,
        summary=summary,
        decision_status=status,
    )
