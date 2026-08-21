from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.engine import (
    analyse,
    build_forecast,
    get_transactions,
    load_csv,
    set_transactions,
    swiss_chf,
)
from app.schemas import (
    AnalysisRequest,
    DashboardResponse,
    ImportResponse,
    ScenarioRequest,
    ScenarioResponse,
)


app = FastAPI(
    title="Financial Decision Radar API",
    version="0.1.0",
    description="Liquidity forecasting and Decision Cards for Swiss SMEs.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Для MVP. Позже ограничить доменом фронтенда.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "transactions": len(get_transactions()),
    }


@app.post(
    "/api/v1/transactions/import",
    response_model=ImportResponse,
)
async def import_transactions(
    file: UploadFile = File(...),
) -> ImportResponse:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Bitte eine CSV-Datei hochladen.",
        )

    try:
        content = await file.read()
        df = load_csv(content)
        set_transactions(df)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    return ImportResponse(
        imported_rows=len(df),
        message="Transaktionen wurden erfolgreich importiert.",
    )


@app.get(
    "/api/v1/dashboard",
    response_model=DashboardResponse,
)
def dashboard() -> DashboardResponse:
    return analyse(
        as_of_date=AnalysisRequest().as_of_date,
        horizon_days=90,
        current_balance=46_800,
        liquidity_buffer=15_000,
    )


@app.post(
    "/api/v1/analysis",
    response_model=DashboardResponse,
)
def run_analysis(
    request: AnalysisRequest,
) -> DashboardResponse:
    return analyse(
        as_of_date=request.as_of_date,
        horizon_days=request.horizon_days,
        current_balance=request.current_balance,
        liquidity_buffer=request.liquidity_buffer,
    )


@app.post(
    "/api/v1/scenarios/simulate",
    response_model=ScenarioResponse,
)
def simulate_scenario(
    request: ScenarioRequest,
) -> ScenarioResponse:
    original = build_forecast(
        as_of_date=request.as_of_date,
        horizon_days=request.horizon_days,
        current_balance=request.current_balance,
    )

    scenario = build_forecast(
        as_of_date=request.as_of_date,
        horizon_days=request.horizon_days,
        current_balance=request.current_balance,
        payment_delay_days=request.payment_delay_days,
        payment_amount=request.payment_amount,
        postpone_payment=request.postpone_payment,
        postpone_days=request.postpone_days,
    )

    original_minimum = min(point.p10 for point in original)
    new_minimum = min(point.p10 for point in scenario)
    buffer_protected = new_minimum >= request.liquidity_buffer

    if buffer_protected:
        result = "Der Liquiditätspuffer wird nicht unterschritten."
        status = "Risiko reduziert"
    else:
        result = "Der Liquiditätspuffer bleibt gefährdet."
        status = "Hohe Priorität"

    summary = (
        f"Wenn Bergmann AG in {request.payment_delay_days} Tagen "
        f"{swiss_chf(request.payment_amount)} bezahlt, liegt der "
        f"pessimistische Mindestbestand bei "
        f"{swiss_chf(new_minimum)}. {result}"
    )

    return ScenarioResponse(
        original_forecast=original,
        new_forecast=scenario,
        original_minimum_balance=original_minimum,
        new_minimum_balance=new_minimum,
        liquidity_buffer=request.liquidity_buffer,
        buffer_protected=buffer_protected,
        summary=summary,
        decision_status=status,
    )
