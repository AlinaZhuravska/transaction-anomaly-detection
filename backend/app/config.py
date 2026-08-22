from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="RADAR_",
        env_file=BACKEND_DIR / ".env",
        extra="ignore",
    )

    app_name: str = "Financial Decision Radar API"
    app_version: str = "0.2.0"
    api_prefix: str = "/api/v1"
    company_name: str = "Jeanine"
    opening_balance: float = 0.0
    buffer_history_months: int = 6
    buffer_coverage_months: float = 1.0
    default_horizon_days: int = 90
    data_dir: Path = BACKEND_DIR / "data"
    default_csv_files: tuple[str, ...] = (
        "jeanine_2025_Account1_2025.csv",
        "jeanine_2025_Account3_2025.csv",
    )
    private_csv_files: tuple[str, ...] = (
        "jeanine_2025_Account1_2025.csv",
    )
    business_csv_files: tuple[str, ...] = (
        "jeanine_2025_Account3_2025.csv",
    )
    default_account_scope: str = "all"

    forecast_simulations: int = 1_000
    forecast_random_seed: int = 42

    fallback_csv_file: str = "sample_transactions.csv"

    cors_origins: tuple[str, ...] = (
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8501",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
