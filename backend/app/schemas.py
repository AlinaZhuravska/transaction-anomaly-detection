"""Diese Datei beschreibt die Daten für Anfragen und Antworten. 
So erhalten Frontend und Backend immer eine klare und gleiche Struktur."""
from pydantic import BaseModel, Field
from typing import Literal
from datetime import date


class EvidenceTransaction(BaseModel):
    date: date
    account_id: str
    counterparty: str
    amount: float
    transaction_name: str


class DecisionCard(BaseModel):
    id: str
    rank: int = Field(ge=1, le=3)
    event_type: Literal[
        "missing_income",
        "expense_increase",
        "liquidity_risk",
    ]
    priority: Literal["high", "medium", "low"]
    status: str
    title: str
    risk: str
    impact: str
    cause: str
    confidence: int = Field(ge=0, le=100)
    confidence_reason: str
    evidence_summary: str
    evidence: list[EvidenceTransaction] = Field(default_factory=list)
    options: list[str] = Field(default_factory=list)


class ForecastPoint(BaseModel):
    date: date
    p10: float
    p50: float
    p90: float


class ForecastEvent(BaseModel):
    date: date
    label: str
    counterparty: str
    amount: float
    direction: Literal["income", "expense"]
    confidence: int


class DataSourceInfo(BaseModel):
    files: list[str]
    rows: int
    accounts: list[str]
    date_from: date
    date_to: date


class AnalysisRequest(BaseModel):
    as_of_date: date | None = None
    horizon_days: Literal[30, 60, 90] = 90
    current_balance: float | None = None
    liquidity_buffer: float | None = Field(default=None, ge=0)


class DashboardResponse(BaseModel):

    company: str

    as_of_date: date

    # Рассчитывается из CSV: доходы минус расходы.
    net_cashflow: float

    # Вводится пользователем. Если не введено — 0.
    available_balance: float

    # Показывает, откуда получен баланс.
    balance_source: Literal["default_zero", "user_input"]

    liquidity_buffer: float

    earliest_shortfall: date | None

    minimum_p10_balance: float

    net_cashflow_method: str

    buffer_method: str

    horizon_days: int

    source: DataSourceInfo

    forecast: list[ForecastPoint]

    forecast_events: list[ForecastEvent]

    decisions: list[DecisionCard]


class ImportResponse(BaseModel):
    message: str
    source: DataSourceInfo


class ScenarioRequest(BaseModel):
    as_of_date: date | None = None
    horizon_days: Literal[30, 60, 90] = 90
    current_balance: float | None = None
    liquidity_buffer: float | None = Field(default=None, ge=0)
    income_counterparty: str = "Bergmann AG"
    payment_delay_days: int = Field(default=7, ge=0, le=60)
    payment_amount: float = Field(default=28_400.0, gt=0)
    postpone_counterparty: str | None = None
    postpone_days: int = Field(default=14, ge=0, le=60)


class ScenarioResponse(BaseModel):
    original_forecast: list[ForecastPoint]
    scenario_forecast: list[ForecastPoint]
    scenario_events: list[ForecastEvent]
    original_minimum_balance: float
    scenario_minimum_balance: float
    liquidity_buffer: float
    buffer_protected: bool
    summary: str
    decision_status: str
