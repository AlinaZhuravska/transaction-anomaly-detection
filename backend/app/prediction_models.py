"""Typed contract shared by the FastAPI anomaly endpoint and the Java client."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class PredictionLocation(BaseModel):
    city: str | None = None
    countryCode: str | None = None
    channel: Literal["physical", "online"]


class PredictionContext(BaseModel):
    typicalAmountMinor: int | None = Field(default=None, ge=0)
    previousRecurringAmountMinor: int | None = Field(default=None, ge=0)
    verifiedMerchantCount: int = Field(default=0, ge=0)
    locationDistanceKm: float | None = Field(default=None, ge=0)
    usualLocationRadiusKm: float | None = Field(default=None, ge=0)


class PredictionRequest(BaseModel):
    transactionId: str = Field(min_length=1)
    accountId: str = Field(min_length=1)
    amountMinor: int = Field(ge=0)
    currency: str = Field(min_length=3, max_length=3)
    merchantName: str = Field(min_length=1)
    category: str = Field(min_length=1)
    bookedAt: datetime
    location: PredictionLocation
    context: PredictionContext = Field(default_factory=PredictionContext)


class PredictionFactor(BaseModel):
    type: Literal["amount", "merchant", "location", "time"]
    result: str
    description: str
    detail: str
    unusual: bool


class PredictionResponse(BaseModel):
    transactionId: str
    score: int = Field(ge=0, le=100)
    level: Literal["normal", "unusual", "high"]
    label: str
    explanation: str
    factors: list[PredictionFactor]
    modelVersion: str
    predictedAt: datetime
