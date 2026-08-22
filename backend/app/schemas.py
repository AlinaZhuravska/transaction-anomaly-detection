"""Diese Datei beschreibt die Daten für Anfragen und Antworten. 
So erhalten Frontend und Backend immer eine klare und gleiche Struktur."""
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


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
    current_balance: float = 46_800.0
    liquidity_buffer: float = Field(default=15_000.0, ge=0)


class DashboardResponse(BaseModel):
    company: str
    as_of_date: date
    available_balance: float
    liquidity_buffer: float
    earliest_shortfall: date | None
    minimum_p10_balance: float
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
    current_balance: float = 46_800.0
    liquidity_buffer: float = Field(default=15_000.0, ge=0)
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
