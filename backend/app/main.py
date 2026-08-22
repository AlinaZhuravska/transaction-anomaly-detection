"""Diese Datei startet die FastAPI-Anwendung und verbindet alle API-Endpunkte.
 So kann das Frontend Analysen und Szenarien abrufen."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.analysis import router as analysis_router
from app.api.prediction import router as prediction_router
from app.api.scenarios import router as scenarios_router
from app.config import get_settings
from app.services.loader import initialize_store


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    initialize_store(settings)
    yield


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Evidence-based liquidity forecasts, Decision Cards and what-if "
        "scenarios for Swiss SMEs."
    ),
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(analysis_router, prefix=settings.api_prefix)
app.include_router(scenarios_router, prefix=settings.api_prefix)
app.include_router(prediction_router)


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok", "version": settings.app_version}
