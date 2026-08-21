from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class ForecastPoint(BaseModel):
    date: date
    p10: float
    p50: float
    p90: float


class EvidenceTransaction(BaseModel):
    date: date
    counterparty: str
    amount: float


class DecisionCard(BaseModel):
    id: str
    priority: Literal["high", "medium", "low"]
    status: str
    title: str
    message: str
    impact: str
    confidence: int = Field(ge=0, le=100)
    confidence_reason: str
    evidence_summary: str
    evidence: list[EvidenceTransaction] = []
    options: list[str] = []


class AnalysisRequest(BaseModel):
    horizon_days: int = Field(default=90, ge=30, le=90)
    current_balance: float = 46_800
    liquidity_buffer: float = 15_000
    as_of_date: date = date(2026, 8, 21)


class DashboardResponse(BaseModel):
    company: str
    as_of_date: date
    available_balance: float
    liquidity_buffer: float
    earliest_shortfall: date | None
    horizon_days: int
    forecast: list[ForecastPoint]
    decisions: list[DecisionCard]


class ScenarioRequest(BaseModel):
    payment_delay_days: int = Field(default=7, ge=0, le=60)
    payment_amount: float = Field(default=28_400, gt=0)
    postpone_payment: Literal["none", "printwerk", "marketing"] = "none"
    postpone_days: int = Field(default=14, ge=0, le=60)
    horizon_days: int = Field(default=90, ge=30, le=90)
    current_balance: float = 46_800
    liquidity_buffer: float = 15_000
    as_of_date: date = date(2026, 8, 21)


class ScenarioResponse(BaseModel):
    original_forecast: list[ForecastPoint]
    new_forecast: list[ForecastPoint]
    original_minimum_balance: float
    new_minimum_balance: float
    liquidity_buffer: float
    buffer_protected: bool
    summary: str
    decision_status: str


class ImportResponse(BaseModel):
    imported_rows: int
    message: str
