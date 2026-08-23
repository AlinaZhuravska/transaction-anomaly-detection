from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


ReviewStatus = Literal["reference", "anomaly", "settled"]
AnalysisMode = Literal["snapshot", "live"]


class CompanyInfo(BaseModel):
    name: str
    bankAdministrator: str
    affectedUser: str
    account: str


class AnalysisInfo(BaseModel):
    status: Literal["completed"]
    mode: AnalysisMode
    modelVersion: str
    featureSetVersion: str
    analyzedAt: str


class DatasetInfo(BaseModel):
    fileName: str
    account: str
    ownerLabel: str
    period: str
    rows: int
    columns: int


class AlertInfo(BaseModel):
    transactionId: str
    title: str
    merchant: str
    date: str
    amount: str
    baseAmount: str
    exchangeRate: float
    consensus: float
    rank: int
    population: int
    agreement: int


class ScoreInfo(BaseModel):
    isolationForest: float
    localOutlierFactor: float
    pcaReconstruction: float


class RankingEvidenceItem(BaseModel):
    transactionId: str
    name: str
    score: float
    date: str
    amount: float
    currency: str
    selected: bool


class EvidenceInfo(BaseModel):
    matchingTransactions: int
    rankingWindowDays: int
    rankingPopulation: int
    rankingEntries: list[RankingEvidenceItem]
    locationAvailable: bool


class MonthlyAnomaly(BaseModel):
    transactionId: str
    title: str
    merchant: str
    date: str
    amount: str
    consensus: float
    rank: int
    agreement: int
    occurrences: int


class AnomalyWindow(BaseModel):
    days: int
    startDate: str
    endDate: str
    totalTransactions: int
    anomalyTransactions: int
    anomalies: list[MonthlyAnomaly]


class CompanyUser(BaseModel):
    id: str
    initials: str
    name: str
    role: str
    access: str
    account: str
    activity: str
    amount: str
    detail: str
    status: ReviewStatus


class TransactionRecord(BaseModel):
    id: str
    title: str
    type: Literal["expense", "income", "transfer"]
    source: str
    target: str
    date: str
    amount: str
    baseAmount: str
    status: ReviewStatus


class AnomalyReview(BaseModel):
    company: CompanyInfo
    analysis: AnalysisInfo
    dataset: DatasetInfo
    alert: AlertInfo
    scores: ScoreInfo
    evidence: EvidenceInfo
    alertWindow: AnomalyWindow
    users: list[CompanyUser]
    transactions: list[TransactionRecord]


class ModelStatus(BaseModel):
    status: Literal["ready"]
    modelVersion: str
    featureSetVersion: str
    defaultDataset: str
    account: str


class ModelTransaction(BaseModel):
    name: str | None = None
    type: str | None = None
    source_id: str | None = None
    source_label: str | None = None
    target_id: str | None = None
    target_label: str | None = None
    transaction_date: str | None = None
    value_date: str | None = None
    amount: float | None = None
    currency: str | None = None
    status: str | None = None
    exchange_rate: float | None = None
    base_amount: float | None = None
    base_currency: str | None = None
    description: str | None = None
    isolation_score: float
    lof_score: float
    pca_score: float
    consensus_anomaly_score: float
    model_agreement: int
    anomaly_rank: int
    is_anomaly: bool
    anomaly_reasons: list[str]
    anomaly_description: str


class ModelAnalysisResponse(BaseModel):
    total_transactions: int
    models: list[str]
    transactions: list[ModelTransaction]
