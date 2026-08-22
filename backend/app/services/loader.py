"""Diese Datei lädt CSV-Dateien und verbindet Transaktionen aus mehreren Konten."""
from __future__ import annotations

from io import BytesIO
from pathlib import Path

import pandas as pd

from app.config import Settings
from app.schemas import DataSourceInfo
from app.services.normalizer import normalize_transactions


_transactions: pd.DataFrame | None = None


def read_csv_bytes(content: bytes, filename: str) -> pd.DataFrame:
    try:
        frame = pd.read_csv(BytesIO(content), sep=None, engine="python")
    except (UnicodeDecodeError, pd.errors.ParserError):
        try:
            frame = pd.read_csv(
                BytesIO(content), sep=None, engine="python", encoding="latin-1"
            )
        except Exception as exc:
            raise ValueError(f"Could not read {filename} as CSV.") from exc
    frame["source_file"] = filename
    return frame


def load_paths(paths: list[Path]) -> pd.DataFrame:
    frames: list[pd.DataFrame] = []
    for path in paths:
        if not path.is_file():
            continue
        frames.append(read_csv_bytes(path.read_bytes(), path.name))
    if not frames:
        raise ValueError("No readable CSV transaction files were found.")
    return normalize_transactions(pd.concat(frames, ignore_index=True))


def discover_default_paths(settings: Settings) -> list[Path]:
    named_paths = [settings.data_dir /
                   name for name in settings.default_csv_files]
    existing_named_paths = [path for path in named_paths if path.is_file()]
    if existing_named_paths:
        return existing_named_paths

    account_files = sorted(settings.data_dir.glob("*_Account*_*.csv"))
    if account_files:
        return account_files

    fallback = settings.data_dir / settings.fallback_csv_file
    return [fallback] if fallback.is_file() else []


def initialize_store(settings: Settings) -> pd.DataFrame:
    global _transactions
    if _transactions is None:
        paths = discover_default_paths(settings)
        if not paths:
            expected = ", ".join(settings.default_csv_files)
            raise ValueError(
                f"Place {expected} or {settings.fallback_csv_file} in {settings.data_dir}."
            )
        _transactions = load_paths(paths)
    return _transactions.copy()


def replace_store(frame: pd.DataFrame) -> pd.DataFrame:
    global _transactions
    _transactions = normalize_transactions(frame)
    return _transactions.copy()


def get_transactions(settings: Settings) -> pd.DataFrame:
    return initialize_store(settings)


def source_info(frame: pd.DataFrame) -> DataSourceInfo:
    accounts = sorted(
        value for value in frame["account_id"].dropna().unique().tolist() if value
    )
    return DataSourceInfo(
        files=sorted(frame["source_file"].dropna().unique().tolist()),
        rows=len(frame),
        accounts=accounts,
        date_from=min(frame["value_date"]),
        date_to=max(frame["value_date"]),
    )


def infer_as_of_date(frame: pd.DataFrame):
    return max(frame["value_date"]) + pd.Timedelta(days=1).to_pytimedelta()
