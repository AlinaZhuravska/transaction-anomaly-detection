"""Diese Datei erstellt maximal drei wichtige Decision Cards mit Risiko,
Ursache, Confidence, Belegen und möglichen Optionen."""

from __future__ import annotations

from datetime import date

import pandas as pd

from app.config import Settings
from app.schemas import DashboardResponse, DecisionCard, EvidenceTransaction
from app.services.forecast import (
    build_forecast,
    earliest_shortfall,
    minimum_p10,
)
from app.services.loader import infer_as_of_date, source_info
from app.services.metrics import (
    calculate_liquidity_buffer,
    calculate_net_cashflow,
)
from app.services.recurring import (
    RecurringPattern,
    detect_expense_increases,
    detect_recurring_patterns,
    missing_expected_incomes,
)


def format_chf(value: float) -> str:
    """Formatiert einen Betrag als CHF."""

    sign = "-" if value < 0 else ""
    number = f"{abs(value):,.0f}".replace(",", "’")

    return f"{sign}CHF {number}"


def _evidence_for_pattern(
    frame: pd.DataFrame,
    pattern: RecurringPattern,
    limit: int = 4,
) -> list[EvidenceTransaction]:
    """Sucht passende Transaktionen für ein wiederkehrendes Muster."""

    matches = frame[
        frame["counterparty_normalized"].eq(
            pattern.counterparty_normalized
        )
        & frame["direction"].eq(pattern.direction)
    ].sort_values(
        "value_date",
        ascending=False,
    )

    return [
        EvidenceTransaction(
            date=row.value_date,
            account_id=str(row.account_id),
            counterparty=str(row.counterparty),
            amount=float(row.base_amount),
            transaction_name=str(row.name),
        )
        for row in matches.head(limit).itertuples()
    ]


def _evidence_for_increase(
    frame: pd.DataFrame,
    counterparty_normalized: str,
    limit: int = 4,
) -> list[EvidenceTransaction]:
    """Sucht Transaktionen für eine gestiegene Ausgabe."""

    matches = frame[
        frame["counterparty_normalized"].eq(
            counterparty_normalized
        )
        & frame["direction"].eq("expense")
    ].sort_values(
        "value_date",
        ascending=False,
    )

    return [
        EvidenceTransaction(
            date=row.value_date,
            account_id=str(row.account_id),
            counterparty=str(row.counterparty),
            amount=float(row.base_amount),
            transaction_name=str(row.name),
        )
        for row in matches.head(limit).itertuples()
    ]


def build_dashboard(
    frame: pd.DataFrame,
    settings: Settings,
    as_of_date: date | None,
    horizon_days: int,
    current_balance: float | None,
    liquidity_buffer: float | None,
) -> DashboardResponse:
    """Berechnet die Dashboard-Daten und maximal drei Decision Cards."""

    effective_as_of_date = as_of_date or infer_as_of_date(frame)

    # Der Netto-Cashflow wird aus allen Transaktionen berechnet.
    net_cashflow = calculate_net_cashflow(frame)

    # Das Guthaben kommt vom Benutzer. Standardwert ist null.
    effective_balance = (
        current_balance
        if current_balance is not None
        else 0.0
    )

    balance_source = (
        "user_input"
        if current_balance is not None
        else "default_zero"
    )

    # Der Benutzer kann den Puffer angeben.
    # Ohne Eingabe wird der Puffer automatisch berechnet.
    effective_buffer = (
        liquidity_buffer
        if liquidity_buffer is not None
        else calculate_liquidity_buffer(
            frame=frame,
            as_of_date=effective_as_of_date,
            history_months=settings.buffer_history_months,
            coverage_months=settings.buffer_coverage_months,
        )
    )

    patterns = detect_recurring_patterns(frame)

    forecast = build_forecast(
        patterns=patterns,
        as_of_date=effective_as_of_date,
        horizon_days=horizon_days,
        current_balance=effective_balance,
    )

    shortfall_date = earliest_shortfall(
        forecast.points,
        effective_buffer,
    )

    minimum_balance = minimum_p10(forecast.points)

    cards: list[DecisionCard] = []

    missing_incomes = missing_expected_incomes(
        patterns,
        effective_as_of_date,
    )

    if missing_incomes:
        missing = max(
            missing_incomes,
            key=lambda item: item.median_amount,
        )

        impact = (
            f"Der Liquiditätspuffer könnte am "
            f"{shortfall_date:%d.%m.%Y} unterschritten werden."
            if shortfall_date
            else "Der erwartete verfügbare Betrag fällt tiefer als geplant."
        )

        cards.append(
            DecisionCard(
                id="missing-income",
                rank=1,
                event_type="missing_income",
                priority="high",
                status="Hohe Priorität",
                title="Erwarteter Zahlungseingang fehlt",
                risk=(
                    f"{format_chf(missing.median_amount)} von "
                    f"{missing.counterparty} wurden erwartet, "
                    "sind bisher jedoch nicht eingegangen."
                ),
                impact=impact,
                cause=(
                    f"Der Zahlungseingang erfolgte zuvor "
                    f"{missing.occurrences} Mal im "
                    f"{missing.frequency} Rhythmus."
                ),
                confidence=missing.confidence,
                confidence_reason=(
                    "Stabiles Datums- und Betragsmuster seit "
                    f"{missing.first_date:%d.%m.%Y}."
                ),
                evidence_summary=(
                    f"{missing.occurrences} ähnliche "
                    "Zahlungseingänge gefunden."
                ),
                evidence=_evidence_for_pattern(
                    frame,
                    missing,
                ),
                options=[
                    (
                        f"Zahlungsstatus mit "
                        f"{missing.counterparty} prüfen"
                    ),
                    "Nicht dringende Zahlung zeitlich verschieben",
                    "Verfügbare Mittel auf einem anderen Konto prüfen",
                    "Finanzierungsmöglichkeiten frühzeitig besprechen",
                ],
            )
        )

    increases = detect_expense_increases(frame)

    if increases:
        increase = increases[0]

        cards.append(
            DecisionCard(
                id="expense-increase",
                rank=len(cards) + 1,
                event_type="expense_increase",
                priority="medium",
                status="Prüfung empfohlen",
                title="Wiederkehrende Ausgabe ist gestiegen",
                risk=(
                    f"Die Zahlung an {increase['counterparty']} "
                    f"liegt {increase['increase_percent']}% über "
                    "dem bisherigen Wert."
                ),
                impact=(
                    "Zusätzliche Belastung: "
                    f"{format_chf(increase['latest'] - increase['baseline'])} "
                    "pro Zahlung."
                ),
                cause=(
                    f"Aktuell {format_chf(increase['latest'])} "
                    "statt durchschnittlich "
                    f"{format_chf(increase['baseline'])}."
                ),
                confidence=increase["confidence"],
                confidence_reason=(
                    "Vergleich mit den vorherigen Zahlungen."
                ),
                evidence_summary=(
                    "Aktuelle und vorherige Beträge "
                    "sind direkt vergleichbar."
                ),
                evidence=_evidence_for_increase(
                    frame,
                    increase["counterparty_normalized"],
                ),
                options=[
                    "Preisänderung oder Vertragsänderung prüfen",
                    "Mögliche Doppelbelastung ausschliessen",
                    "Liquiditätsplanung aktualisieren",
                ],
            )
        )

    if shortfall_date and len(cards) < 3:
        driver_events = [
            event
            for event in forecast.events
            if event.date <= shortfall_date
            and event.amount < 0
        ]

        driver_events = sorted(
            driver_events,
            key=lambda event: event.amount,
        )[:3]

        cause = ", ".join(
            (
                f"{event.counterparty}: "
                f"{format_chf(abs(event.amount))}"
            )
            for event in driver_events
        )

        if not cause:
            cause = (
                "Mehrere erwartete Auszahlungen "
                "treiben den Rückgang."
            )

        cards.append(
            DecisionCard(
                id="liquidity-risk",
                rank=len(cards) + 1,
                event_type="liquidity_risk",
                priority="high",
                status="Zukünftiges Risiko",
                title="Liquiditätspuffer gefährdet",
                risk=(
                    "Im ungünstigen Szenario fällt das Guthaben auf "
                    f"{format_chf(minimum_balance)}."
                ),
                impact=(
                    f"Der Puffer von "
                    f"{format_chf(effective_buffer)} wird erstmals "
                    f"am {shortfall_date:%d.%m.%Y} unterschritten."
                ),
                cause=cause,
                confidence=89,
                confidence_reason=(
                    "Berechnet aus wiederkehrenden Einnahmen "
                    "und Ausgaben mit historischen "
                    "Schwankungsbreiten."
                ),
                evidence_summary=(
                    "Die verursachenden Zahlungen "
                    "sind im Forecast markiert."
                ),
                options=[
                    "Zahlungsdatum in einem Szenario verändern",
                    "Nicht dringende Ausgabe verschieben",
                    "Verfügbare Reserven prüfen",
                ],
            )
        )

    for rank, card in enumerate(cards[:3], start=1):
        card.rank = rank

    return DashboardResponse(
        company=settings.company_name,
        as_of_date=effective_as_of_date,
        net_cashflow=net_cashflow,
        available_balance=effective_balance,
        balance_source=balance_source,
        liquidity_buffer=effective_buffer,
        earliest_shortfall=shortfall_date,
        minimum_p10_balance=minimum_balance,
        net_cashflow_method=(
            "Einnahmen minus Ausgaben; "
            "interne Transfers neutral."
        ),
        buffer_method=(
            "Median der monatlichen Ausgaben der letzten "
            f"{settings.buffer_history_months} "
            "vollständigen Monate."
        ),
        horizon_days=horizon_days,
        source=source_info(frame),
        forecast=forecast.points,
        forecast_events=forecast.events,
        decisions=cards[:3],
    )
