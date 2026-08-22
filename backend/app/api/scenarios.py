"""Diese Datei stellt den Endpunkt für Was-wäre-wenn-Szenarien bereit. 
Der Benutzer kann Zahlungsdaten oder Beträge verändern."""
from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.schemas import ScenarioRequest, ScenarioResponse
from app.services.loader import get_transactions
from app.services.scenarios import simulate_scenario


router = APIRouter(tags=["scenarios"])


@router.post("/scenarios/simulate", response_model=ScenarioResponse)
def run_scenario(request: ScenarioRequest) -> ScenarioResponse:
    settings = get_settings()
    try:
        frame = get_transactions(settings)
        return simulate_scenario(frame, request)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
