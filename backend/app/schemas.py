"""Diese Datei beschreibt die Daten für API-Anfragen und API-Antworten.

Frontend und Backend verwenden dadurch dieselbe klare Datenstruktur.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


AccountScope = Literal["private", "business", "all"]

DecisionEventType = Literal[
    "missing_income",
    "expense_increase",
    "liquidity_risk",
    "duplicate_charge",
    "amount_anomaly",
]

DecisionPriority = Literal[
    "high",
    "medium",
    "low",
]


class EvidenceTransaction(BaseModel):
    """Eine Transaktion, die eine Entscheidung unterstützt."""

    date: date
    account_id: str
    counterparty: str
    amount: float
    transaction_name: str


class DecisionCard(BaseModel):
    """Eine priorisierte finanzielle Entscheidung."""

    id: str
    rank: int = Field(ge=1, le=3)
    event_type: DecisionEventType
    priority: DecisionPriority
    status: str
    title: str
    risk: str
    impact: str
    cause: str
    confidence: int = Field(ge=0, le=100)
    confidence_reason: str
    evidence_summary: str
    evidence: list[EvidenceTransaction] = Field(
        default_factory=list
    )
    options: list[str] = Field(
        default_factory=list
    )


class ForecastPoint(BaseModel):
    """Ein Tageswert der Liquiditätsprognose."""

    date: date
    p10: float
    p50: float
    p90: float


class ForecastEvent(BaseModel):
    """Eine erwartete Zahlung innerhalb der Prognose."""

    date: date
    label: str
    counterparty: str
    amount: float
    direction: Literal["income", "expense"]
    confidence: int = Field(ge=0, le=100)


class DataSourceInfo(BaseModel):
    """Informationen über die verwendeten CSV-Dateien."""

    files: list[str]
    rows: int
    accounts: list[str]
    date_from: date
    date_to: date


class ForecastModelInfo(BaseModel):
    """Informationen über das verwendete Prognosemodell."""

    name: str
    version: str
    simulations: int = Field(ge=1)
    training_rows: int = Field(ge=0)
    history_days: int = Field(ge=0)
    random_seed: int


class BacktestFold(BaseModel):
    """Ergebnis eines historischen Testzeitraums."""

    cutoff_date: date
    horizon_days: int = Field(ge=1)
    mae_p50: float = Field(ge=0)
    pinball_p10: float = Field(ge=0)
    pinball_p90: float = Field(ge=0)
    interval_coverage: float = Field(ge=0, le=1)


class ModelQualityResponse(BaseModel):
    """Zusammenfassung der Qualität des Prognosemodells."""

    account_scope: AccountScope
    folds: list[BacktestFold]
    mean_mae_p50: float = Field(ge=0)
    mean_pinball_p10: float = Field(ge=0)
    mean_pinball_p90: float = Field(ge=0)
    mean_interval_coverage: float = Field(ge=0, le=1)
    target_interval_coverage: float = Field(
        default=0.80,
        ge=0,
        le=1,
    )


class AnalysisRequest(BaseModel):
    """Parameter für die Finanzanalyse."""

    as_of_date: date | None = None
    horizon_days: Literal[30, 60, 90] = 90

    # Optionaler Wert, der vom Benutzer eingegeben wird.
    current_balance: float | None = None

    # Der Puffer wird automatisch berechnet,
    # kann aber manuell überschrieben werden.
    liquidity_buffer: float | None = Field(
        default=None,
        ge=0,
    )

    # Account1 = private, Account3 = business.
    account_scope: AccountScope = "all"


class DashboardResponse(BaseModel):
    """Antwort mit KPI, Prognose und Decision Cards."""

    company: str
    account_scope: AccountScope
    as_of_date: date

    # Einnahmen minus Ausgaben im ausgewählten Kontobereich.
    net_cashflow: float

    # Benutzerwert oder klar markierter Schätzwert.
    available_balance: float

    balance_source: Literal[
        "estimated_from_net_cashflow",
        "user_input",
    ]

    liquidity_buffer: float
    earliest_shortfall: date | None
    minimum_p10_balance: float
    net_cashflow_method: str
    buffer_method: str
    forecast_model: ForecastModelInfo
    horizon_days: Literal[30, 60, 90]
    source: DataSourceInfo
    forecast: list[ForecastPoint]
    forecast_events: list[ForecastEvent]
    decisions: list[DecisionCard]


class ImportResponse(BaseModel):
    """Antwort nach dem Import von CSV-Dateien."""

    message: str
    source: DataSourceInfo


class ScenarioRequest(BaseModel):
    """Parameter für ein Was-wäre-wenn-Szenario."""

    as_of_date: date | None = None
    horizon_days: Literal[30, 60, 90] = 90
    current_balance: float | None = None

    liquidity_buffer: float | None = Field(
        default=None,
        ge=0,
    )

    account_scope: AccountScope = "all"

    # Die echten Werte kommen aus der Analyse oder vom Frontend.
    income_counterparty: str = Field(min_length=1)

    payment_delay_days: int = Field(
        default=7,
        ge=0,
        le=60,
    )

    payment_amount: float = Field(gt=0)

    postpone_counterparty: str | None = None

    postpone_days: int = Field(
        default=14,
        ge=0,
        le=60,
    )


class ScenarioResponse(BaseModel):
    """Ergebnis eines Was-wäre-wenn-Szenarios."""

    original_forecast: list[ForecastPoint]
    scenario_forecast: list[ForecastPoint]
    scenario_events: list[ForecastEvent]
    original_minimum_balance: float
    scenario_minimum_balance: float
    liquidity_buffer: float
    buffer_protected: bool
    summary: str
    decision_status: str
