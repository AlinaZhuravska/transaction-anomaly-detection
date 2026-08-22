"""Diese Datei stellt Endpunkte für CSV-Import, Finanzanalyse,
Dashboard-Daten und Modellqualität bereit.
"""

from __future__ import annotations

from typing import Literal

import pandas as pd
from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from app.config import get_settings
from app.schemas import (
    AnalysisRequest,
    DashboardResponse,
    ImportResponse,
    ModelQualityResponse,
)
from app.services.backtesting import rolling_backtest
from app.services.decisions import build_dashboard
from app.services.loader import (
    get_transactions,
    read_csv_bytes,
    replace_store,
    source_info,
)


router = APIRouter(tags=["analysis"])


@router.post(
    "/transactions/import",
    response_model=ImportResponse,
)
async def import_transactions(
    files: list[UploadFile] = File(...),
) -> ImportResponse:
    """Importiert eine oder mehrere CSV-Dateien."""

    csv_files = [
        file
        for file in files
        if file.filename and file.filename.lower().endswith(".csv")
    ]

    if not csv_files:
        raise HTTPException(
            status_code=400,
            detail="Mindestens eine CSV-Datei hochladen.",
        )

    frames: list[pd.DataFrame] = []

    try:
        for file in csv_files:
            content = await file.read()

            frames.append(
                read_csv_bytes(
                    content,
                    file.filename or "uploaded.csv",
                )
            )

        combined = pd.concat(frames, ignore_index=True)
        normalized = replace_store(combined)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    return ImportResponse(
        message=f"{len(csv_files)} CSV-Datei(en) erfolgreich importiert.",
        source=source_info(normalized),
    )


@router.get(
    "/dashboard",
    response_model=DashboardResponse,
)
def get_dashboard() -> DashboardResponse:
    """Liefert das Dashboard für den Standard-Kontobereich."""

    settings = get_settings()

    try:
        frame = get_transactions(settings)

        return build_dashboard(
            frame=frame,
            settings=settings,
            as_of_date=None,
            horizon_days=settings.default_horizon_days,
            current_balance=None,
            liquidity_buffer=None,
            account_scope=settings.default_account_scope,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc


@router.post(
    "/analysis",
    response_model=DashboardResponse,
)
def run_analysis(
    request: AnalysisRequest,
) -> DashboardResponse:
    """Berechnet KPI, Prognose und Decision Cards."""

    settings = get_settings()

    try:
        frame = get_transactions(settings)

        return build_dashboard(
            frame=frame,
            settings=settings,
            as_of_date=request.as_of_date,
            horizon_days=request.horizon_days,
            current_balance=request.current_balance,
            liquidity_buffer=request.liquidity_buffer,
            account_scope=request.account_scope,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc


@router.get(
    "/model/quality",
    response_model=ModelQualityResponse,
)
def get_model_quality(
    account_scope: Literal[
        "private",
        "business",
        "all",
    ] = "business",
    horizon_days: int = Query(
        default=30,
        ge=7,
        le=90,
    ),
) -> ModelQualityResponse:
    """Prüft die Prognose mit historischen Zeitfenstern."""

    settings = get_settings()

    try:
        frame = get_transactions(settings)

        return rolling_backtest(
            frame=frame,
            settings=settings,
            account_scope=account_scope,
            horizon_days=horizon_days,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc
