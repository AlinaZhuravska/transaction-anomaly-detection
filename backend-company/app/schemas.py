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


class EvidenceInfo(BaseModel):
    matchingTransactions: int
    topConsensusScores: list[float]
    locationAvailable: bool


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
    users: list[CompanyUser]
    transactions: list[TransactionRecord]


class ModelStatus(BaseModel):
    status: Literal["ready"]
    modelVersion: str
    featureSetVersion: str
    defaultDataset: str
    account: str
