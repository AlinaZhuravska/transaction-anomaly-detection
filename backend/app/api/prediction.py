"""HTTP boundary for transaction anomaly predictions."""

from fastapi import APIRouter

from app.prediction_models import PredictionRequest, PredictionResponse
from app.services.anomaly import predict_anomaly


router = APIRouter(tags=["anomaly prediction"])


@router.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    return predict_anomaly(request)
