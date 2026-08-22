"""Diese Datei erstellt maximal drei wichtige Decision Cards.

Die Analyse wird getrennt für private und geschäftliche Konten durchgeführt.
"""

from __future__ import annotations

from datetime import date

import pandas as pd

from app.config import Settings
from app.schemas import (
    DashboardResponse,
    DecisionCard,
    EvidenceTransaction,
)
from app.services.account_scope import (
    AccountScope,
    select_account_scope,
)
from app.services.forecast import (
    earliest_shortfall,
    minimum_p10,
)
from app.services.forecast import build_probabilistic_forecast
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
from app.services.anomalies import (
    TransactionAnomaly,
    detect_transaction_anomalies,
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
    """Sucht Transaktionen für ein wiederkehrendes Muster."""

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
    """Sucht Belege für eine gestiegene Ausgabe."""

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


def _card_for_anomaly(
    anomaly: TransactionAnomaly,
) -> DecisionCard:
    """Wandelt eine erkannte Auffälligkeit in eine Decision Card um."""

    return DecisionCard(
        id=anomaly.id,
        rank=1,
        event_type=anomaly.event_type,
        priority=anomaly.priority,
        status=anomaly.status,
        title=anomaly.title,
        risk=anomaly.risk,
        impact=anomaly.impact,
        cause=anomaly.cause,
        confidence=anomaly.confidence,
        confidence_reason=anomaly.confidence_reason,
        evidence_summary=anomaly.evidence_summary,
        evidence=list(anomaly.evidence),
        options=list(anomaly.options),
    )


def _select_decision_cards(
    cards: list[DecisionCard],
) -> list[DecisionCard]:
    """Priorisiert alle Kandidaten und wählt maximal drei Karten."""

    priority_order = {
        "high": 0,
        "medium": 1,
        "low": 2,
    }

    event_order = {
        "liquidity_risk": 0,
        "missing_income": 1,
        "amount_anomaly": 2,
        "duplicate_charge": 3,
        "expense_increase": 4,
    }

    selected = sorted(
        cards,
        key=lambda card: (
            priority_order.get(card.priority, 3),
            event_order.get(card.event_type, 9),
            -card.confidence,
            card.id,
        ),
    )[:3]

    for rank, card in enumerate(
        selected,
        start=1,
    ):
        card.rank = rank

    return selected


def build_dashboard(
    frame: pd.DataFrame,
    settings: Settings,
    as_of_date: date | None,
    horizon_days: int,
    current_balance: float | None,
    liquidity_buffer: float | None,
    account_scope: AccountScope = "all",
) -> DashboardResponse:
    """Berechnet KPI, Prognose und Decision Cards für einen Kontobereich."""

    # Account1 = private, Account3 = business.
    scoped_frame = select_account_scope(
        frame=frame,
        settings=settings,
        scope=account_scope,
    )

    effective_as_of_date = (
        as_of_date
        or infer_as_of_date(scoped_frame)
    )

    # Nur Transaktionen des ausgewählten Bereichs.
    net_cashflow = calculate_net_cashflow(scoped_frame)

    effective_balance = (
        float(current_balance)
        if current_balance is not None
        else net_cashflow
    )

    balance_source = (
        "user_input"
        if current_balance is not None
        else "estimated_from_net_cashflow"
    )

    # Der Puffer wird aus den Ausgaben des ausgewählten Bereichs berechnet.
    effective_buffer = (
        liquidity_buffer
        if liquidity_buffer is not None
        else calculate_liquidity_buffer(
            frame=scoped_frame,
            as_of_date=effective_as_of_date,
            history_months=settings.buffer_history_months,
            coverage_months=settings.buffer_coverage_months,
        )
    )

    patterns = detect_recurring_patterns(scoped_frame)

    # Modell 2.0: probabilistische Prognose mit p10, p50 und p90.
    forecast = build_probabilistic_forecast(
        frame=scoped_frame,
        patterns=patterns,
        as_of_date=effective_as_of_date,
        horizon_days=horizon_days,
        current_balance=effective_balance,
        simulations=settings.forecast_simulations,
        random_seed=settings.forecast_random_seed,
    )

    forecast_shortfall_date = earliest_shortfall(
        forecast.points,
        effective_buffer,
    )

    buffer_already_below = (
        effective_balance < effective_buffer
    )

    shortfall_date = (
        effective_as_of_date
        if buffer_already_below
        else forecast_shortfall_date
    )

    minimum_balance = minimum_p10(forecast.points)

    cards: list[DecisionCard] = []

    # Karte 1: erwarteter Zahlungseingang fehlt.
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
            (
                "Der Liquiditätspuffer könnte am "
                f"{shortfall_date:%d.%m.%Y} unterschritten werden."
            )
            if shortfall_date
            else (
                "Der erwartete verfügbare Betrag "
                "fällt tiefer als geplant."
            )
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
                    scoped_frame,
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

    # Karte 2: wiederkehrende Ausgabe ist gestiegen.
    increases = detect_expense_increases(scoped_frame)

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
                    f"Die Zahlung an {increase['counterparty']} liegt "
                    f"{increase['increase_percent']}% über "
                    "dem bisherigen Wert."
                ),
                impact=(
                    "Zusätzliche Belastung: "
                    f"{format_chf(
                        increase['latest'] - increase['baseline']
                    )} pro Zahlung."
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
                    scoped_frame,
                    increase["counterparty_normalized"],
                ),
                options=[
                    "Preisänderung oder Vertragsänderung prüfen",
                    "Mögliche Doppelbelastung ausschliessen",
                    "Liquiditätsplanung aktualisieren",
                ],
            )
        )

    # Karte 3: Liquiditätspuffer wird möglicherweise unterschritten.
    if shortfall_date is not None:
        if buffer_already_below:
            balance_description = (
                "Der eingegebene Kontostand"
                if balance_source == "user_input"
                else "Der aus dem Netto-Cashflow geschätzte Startwert"
            )

            liquidity_risk = (
                f"{balance_description} von "
                f"{format_chf(effective_balance)} liegt bereits "
                f"{format_chf(effective_buffer - effective_balance)} "
                "unter dem Liquiditätspuffer."
            )

            liquidity_impact = (
                f"Der Puffer von {format_chf(effective_buffer)} "
                f"ist am Datenstand "
                f"{effective_as_of_date:%d.%m.%Y} bereits unterschritten."
            )

            liquidity_cause = (
                "Der verwendete Startwert ist niedriger als der aus den "
                "historischen monatlichen Ausgaben berechnete Puffer."
            )

            liquidity_confidence = (
                99
                if balance_source == "user_input"
                else 65
            )

            liquidity_confidence_reason = (
                (
                    "Der Kontostand wurde vom Benutzer eingegeben und "
                    "direkt mit dem berechneten Puffer verglichen."
                )
                if balance_source == "user_input"
                else (
                    "Der Startwert wurde aus dem Netto-Cashflow geschätzt. "
                    "Für eine zuverlässigere Einschätzung sollte das "
                    "aktuelle Guthaben eingegeben werden."
                )
            )

        else:
            liquidity_risk = (
                "Im ungünstigen Szenario fällt das Guthaben auf "
                f"{format_chf(minimum_balance)}."
            )

            liquidity_impact = (
                f"Der Puffer von {format_chf(effective_buffer)} "
                f"wird voraussichtlich erstmals am "
                f"{shortfall_date:%d.%m.%Y} unterschritten."
            )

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

            liquidity_cause = ", ".join(
                (
                    f"{event.counterparty}: "
                    f"{format_chf(abs(event.amount))}"
                )
                for event in driver_events
            )

            if not liquidity_cause:
                liquidity_cause = (
                    "Mehrere erwartete Auszahlungen "
                    "treiben den prognostizierten Rückgang."
                )

            liquidity_confidence = 89

            liquidity_confidence_reason = (
                "Berechnet aus wiederkehrenden Einnahmen, "
                "Ausgaben und historischen Schwankungen."
            )

        cards.append(
            DecisionCard(
                id="liquidity-risk",
                rank=1,
                event_type="liquidity_risk",
                priority="high",
                status=(
                    "Puffer bereits unterschritten"
                    if buffer_already_below
                    else "Zukünftiges Risiko"
                ),
                title=(
                    "Liquiditätspuffer bereits unterschritten"
                    if buffer_already_below
                    else "Liquiditätspuffer gefährdet"
                ),
                risk=liquidity_risk,
                impact=liquidity_impact,
                cause=liquidity_cause,
                confidence=liquidity_confidence,
                confidence_reason=liquidity_confidence_reason,
                evidence_summary=(
                    "Startwert und Liquiditätspuffer wurden direkt verglichen."
                    if buffer_already_below
                    else (
                        "Die verursachenden Zahlungen "
                        "sind im Forecast markiert."
                    )
                ),
                options=[
                    "Aktuelles Guthaben eingeben oder prüfen",
                    "Nicht dringende Ausgabe verschieben",
                    "Verfügbare Reserven prüfen",
                ],
            )
        )

    anomalies = detect_transaction_anomalies(scoped_frame)

    # Nur die stärkste Auffälligkeit pro Typ wird als Kandidat verwendet.
    strongest_anomalies: dict[str, TransactionAnomaly] = {}

    for anomaly in anomalies:
        strongest_anomalies.setdefault(
            anomaly.event_type,
            anomaly,
        )

    cards.extend(
        _card_for_anomaly(anomaly)
        for anomaly in strongest_anomalies.values()
    )

    selected_cards = _select_decision_cards(cards)

    if forecast.model_info is None:
        raise ValueError(
            "Informationen über das Prognosemodell fehlen."
        )

    return DashboardResponse(
        company=settings.company_name,
        account_scope=account_scope,
        as_of_date=effective_as_of_date,
        net_cashflow=net_cashflow,
        available_balance=effective_balance,
        balance_source=balance_source,
        liquidity_buffer=effective_buffer,
        earliest_shortfall=shortfall_date,
        minimum_p10_balance=minimum_balance,
        net_cashflow_method=(
            f"Einnahmen minus Ausgaben im Bereich {account_scope}; "
            "bereichsinterne Transfers sind neutral."
        ),
        buffer_method=(
            "Median der monatlichen Ausgaben der letzten "
            f"{settings.buffer_history_months} "
            "vollständigen Monate."
        ),
        forecast_model=forecast.model_info,
        horizon_days=horizon_days,
        source=source_info(scoped_frame),
        forecast=forecast.points,
        forecast_events=forecast.events,
        decisions=selected_cards,
    )
