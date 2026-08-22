from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.anomalies import router as anomalies_router
from app.services.analysis import FEATURE_SET_VERSION, MODEL_VERSION


def _cors_origins() -> list[str]:
    configured = os.getenv(
        "NIVO_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


app = FastAPI(
    title="Nivo AG Anomaly Review API",
    version="0.1.0",
    description=(
        "Isolated API that combines the Account3 dataset snapshot with the "
        "three-model anomaly detector for the Nivo AG review frontend."
    ),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(anomalies_router, prefix="/api")


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "modelVersion": MODEL_VERSION,
        "featureSetVersion": FEATURE_SET_VERSION,
    }

