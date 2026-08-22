"""Diese Datei stellt Endpunkte für CSV-Import, 
Finanzanalyse und Dashboard-Daten bereit."""
from __future__ import annotations

import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import get_settings
from app.schemas import AnalysisRequest, DashboardResponse, ImportResponse
from app.services.decisions import build_dashboard
from app.services.loader import (
    get_transactions,
    read_csv_bytes,
    replace_store,
    source_info,
)


router = APIRouter(tags=["analysis"])


@router.post("/transactions/import", response_model=ImportResponse)
async def import_transactions(
    files: list[UploadFile] = File(...),
) -> ImportResponse:
    csv_files = [
        file for file in files if file.filename and file.filename.lower().endswith(".csv")]
    if not csv_files:
        raise HTTPException(
            status_code=400, detail="Upload at least one CSV file.")

    frames: list[pd.DataFrame] = []
    try:
        for file in csv_files:
            frames.append(read_csv_bytes(await file.read(), file.filename or "uploaded.csv"))
        normalized = replace_store(pd.concat(frames, ignore_index=True))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return ImportResponse(
        message=f"{len(csv_files)} CSV file(s) imported successfully.",
        source=source_info(normalized),
    )


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard() -> DashboardResponse:
    settings = get_settings()
    try:
        frame = get_transactions(settings)
        return build_dashboard(
            frame=frame,
            settings=settings,
            as_of_date=None,
            horizon_days=settings.default_horizon_days,
            current_balance=settings.default_balance,
            liquidity_buffer=settings.default_liquidity_buffer,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/analysis", response_model=DashboardResponse)
def run_analysis(request: AnalysisRequest) -> DashboardResponse:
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
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
