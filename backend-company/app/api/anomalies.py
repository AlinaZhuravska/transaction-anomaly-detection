from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.schemas import AnomalyReview, ModelAnalysisResponse, ModelStatus
from app.services.analysis import (
    DEFAULT_DATASET,
    EXPECTED_ACCOUNT_ID,
    EXPECTED_ACCOUNT_LABEL,
    FEATURE_SET_VERSION,
    MODEL_VERSION,
    analyze_dataframe,
    analyze_model_data,
    get_default_model_data,
    get_default_review,
    read_uploaded_csv,
)


router = APIRouter(tags=["anomalies"])


@router.get("/model/status", response_model=ModelStatus)
def model_status() -> ModelStatus:
    return ModelStatus(
        status="ready",
        modelVersion=MODEL_VERSION,
        featureSetVersion=FEATURE_SET_VERSION,
        defaultDataset=DEFAULT_DATASET.name,
        account=f"{EXPECTED_ACCOUNT_ID} · {EXPECTED_ACCOUNT_LABEL}",
    )


@router.get("/anomalies/default", response_model=AnomalyReview)
def default_analysis() -> AnomalyReview:
    try:
        return get_default_review()
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/model-data/default", response_model=ModelAnalysisResponse)
def default_model_data() -> ModelAnalysisResponse:
    try:
        return get_default_model_data()
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/model-data/upload", response_model=ModelAnalysisResponse)
async def upload_model_data(file: UploadFile = File(...)) -> ModelAnalysisResponse:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="A CSV file is required.")
    try:
        return analyze_model_data(read_uploaded_csv(await file.read()))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/anomalies/upload", response_model=AnomalyReview)
async def upload_analysis(file: UploadFile = File(...)) -> AnomalyReview:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="A CSV file is required.")

    try:
        content = await file.read()
        df = read_uploaded_csv(content)
        return analyze_dataframe(df, file_name=file.filename, mode="live")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
