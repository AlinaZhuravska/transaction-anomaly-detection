from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from io import BytesIO
from pathlib import Path
import re

import pandas as pd

from app.schemas import (
    AlertInfo,
    AnalysisInfo,
    AnomalyReview,
    AnomalyWindow,
    CompanyInfo,
    CompanyUser,
    DatasetInfo,
    EvidenceInfo,
    MonthlyAnomaly,
    ModelAnalysisResponse,
    ModelTransaction,
    RankingEvidenceItem,
    ScoreInfo,
    TransactionRecord,
)
from ml import detect_anomalies


BACKEND_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATASET = BACKEND_ROOT / "data" / "jeanine_2025_Account3_2025.csv"
MODEL_VERSION = "feature-ml@436c20c"
FEATURE_SET_VERSION = "behavioral-12-v1"
EXPECTED_ACCOUNT_ID = "Account3"
EXPECTED_ACCOUNT_LABEL = "KK-Konto"
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

COMPANY = CompanyInfo(
    name="Nivo AG",
    bankAdministrator="Jeanine Keller",
    affectedUser="Jane Doe",
    account="Account3 · KK-Konto",
)


def read_uploaded_csv(content: bytes) -> pd.DataFrame:
    if not content:
        raise ValueError("The uploaded CSV is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise ValueError("The uploaded CSV exceeds the 5 MB limit.")

    try:
        return pd.read_csv(BytesIO(content))
    except Exception as exc:
        raise ValueError("The uploaded file is not a readable CSV.") from exc


def _optional_text(value: object) -> str | None:
    if value is None or pd.isna(value):
        return None
    text = str(value).strip()
    return text or None


def _optional_float(value: object) -> float | None:
    if value is None or pd.isna(value):
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if pd.notna(parsed) else None


def _model_reasons(row: pd.Series) -> list[str]:
    model_labels = (
        ("Isolation Forest", "isolation_score"),
        ("Local Outlier Factor", "lof_score"),
        ("PCA reconstruction", "pca_score"),
    )
    reasons = [
        f"{label} places this transaction in its most unusual 10%."
        for label, field in model_labels
        if _as_float(row.get(field)) >= 0.9
    ]
    if not reasons:
        reasons.append(
            "No individual detector places this transaction in its most unusual 10%."
        )
    return reasons


def _model_transaction(row: pd.Series) -> ModelTransaction:
    agreement = int(_as_float(row.get("model_agreement")))
    is_anomaly = agreement >= 2
    return ModelTransaction(
        name=_optional_text(row.get("name")),
        type=_optional_text(row.get("type")),
        source_id=_optional_text(row.get("source_id")),
        source_label=_optional_text(row.get("source_label")),
        target_id=_optional_text(row.get("target_id")),
        target_label=_optional_text(row.get("target_label")),
        transaction_date=_optional_text(row.get("transaction_date")),
        value_date=_optional_text(row.get("value_date")),
        amount=_optional_float(row.get("amount")),
        currency=_optional_text(row.get("currency")),
        status=_optional_text(row.get("status")),
        exchange_rate=_optional_float(row.get("exchange_rate")),
        base_amount=_optional_float(row.get("base_amount")),
        base_currency=_optional_text(row.get("base_currency")),
        description=_optional_text(row.get("description")),
        isolation_score=_as_float(row.get("isolation_score")),
        lof_score=_as_float(row.get("lof_score")),
        pca_score=_as_float(row.get("pca_score")),
        consensus_anomaly_score=_as_float(row.get("consensus_anomaly_score")),
        model_agreement=agreement,
        anomaly_rank=int(_as_float(row.get("anomaly_rank"))),
        is_anomaly=is_anomaly,
        anomaly_reasons=_model_reasons(row),
        anomaly_description=(
            f"{agreement} of 3 independent detectors place this transaction among "
            "the account history's strongest unusualness signals. Human review is required."
            if is_anomaly
            else "The ensemble does not return a strong multi-model anomaly signal for this transaction."
        ),
    )


def analyze_model_data(df: pd.DataFrame) -> ModelAnalysisResponse:
    _validate_company_account(df)
    ranked = detect_anomalies(df.reset_index(drop=True).copy())
    return ModelAnalysisResponse(
        total_transactions=len(ranked),
        models=["Isolation Forest", "Local Outlier Factor", "PCA reconstruction"],
        transactions=[_model_transaction(row) for _, row in ranked.iterrows()],
    )


def _validate_company_account(df: pd.DataFrame) -> None:
    required = {
        "name",
        "type",
        "source_id",
        "source_label",
        "target_id",
        "target_label",
        "transaction_date",
        "amount",
    }
    missing = required.difference(df.columns)
    if missing:
        raise ValueError(
            "Missing required columns: " + ", ".join(sorted(missing))
        )

    account_ids = pd.concat(
        [df["source_id"], df["target_id"]], ignore_index=True
    ).dropna().astype(str)
    if EXPECTED_ACCOUNT_ID not in set(account_ids):
        raise ValueError(
            "This isolated company application accepts Account3 data only."
        )


def _as_text(value: object, fallback: str = "") -> str:
    if pd.isna(value):
        return fallback
    return str(value)


def _as_float(value: object, fallback: float = 0.0) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return fallback
    if pd.isna(parsed):
        return fallback
    return parsed


def _format_date(value: object) -> str:
    parsed = pd.to_datetime(value, errors="coerce")
    if pd.isna(parsed):
        return _as_text(value, "Date unavailable")
    return parsed.strftime("%d %b %Y")


def _format_money(amount: object, currency: object) -> str:
    return f"{_as_text(currency, 'CHF')} {_as_float(amount):,.2f}"


def _slug(value: object) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", _as_text(value).lower()).strip("-")
    return slug[:36] or "transaction"


def _transaction_id(row: pd.Series) -> str:
    date = pd.to_datetime(row.get("transaction_date"), errors="coerce")
    date_token = date.strftime("%Y-%m-%d") if not pd.isna(date) else "unknown-date"
    source_row = int(_as_float(row.get("_source_row"), 0))
    return f"tx-{date_token}-{_slug(row.get('target_label'))}-{source_row}"


def _merchant(row: pd.Series) -> str:
    source_id = _as_text(row.get("source_id"))
    if source_id == EXPECTED_ACCOUNT_ID:
        return _as_text(row.get("target_label"), "Unknown counterparty")
    if source_id == "Account1":
        return "External settlement account"
    return _as_text(row.get("source_label"), "Unknown counterparty")


def _source_label(row: pd.Series) -> str:
    source_id = _as_text(row.get("source_id"), "Unknown")
    source_label = _as_text(row.get("source_label"), "Unknown")
    if source_id == "Account1":
        return "External settlement account"
    return f"{source_id} · {source_label}"


def _transaction_record(row: pd.Series, anomaly: bool) -> TransactionRecord:
    transaction_type = _as_text(row.get("type"), "transfer").lower()
    if transaction_type not in {"expense", "income", "transfer"}:
        transaction_type = "transfer"

    return TransactionRecord(
        id=_transaction_id(row),
        title=_as_text(row.get("name"), "Untitled transaction"),
        type=transaction_type,
        source=_source_label(row),
        target=_merchant(row),
        date=_format_date(row.get("transaction_date")),
        amount=_format_money(row.get("amount"), row.get("currency")),
        baseAmount=_format_money(
            row.get("base_amount", row.get("amount")),
            row.get("base_currency", row.get("currency")),
        ),
        status="anomaly" if anomaly else "settled",
    )


def _monthly_anomaly_window(
    ranked: pd.DataFrame,
    alert_date: pd.Timestamp,
) -> AnomalyWindow:
    end_date = pd.Timestamp(alert_date).normalize()
    start_date = end_date - pd.DateOffset(days=29)
    window = ranked[
        ranked["_sort_date"].between(start_date, end_date, inclusive="both")
    ].copy()
    window["_monthly_rank"] = (
        pd.to_numeric(window["consensus_anomaly_score"], errors="coerce")
        .rank(method="dense", ascending=False)
        .astype(int)
    )
    candidates = window[
        pd.to_numeric(window["model_agreement"], errors="coerce").fillna(0) >= 2
    ].copy()
    anomalies: list[MonthlyAnomaly] = []
    for _, row in candidates.iterrows():
        anomalies.append(
            MonthlyAnomaly(
                transactionId=_transaction_id(row),
                title=_as_text(row.get("name"), "Untitled transaction"),
                merchant=_merchant(row),
                date=_format_date(row.get("transaction_date")),
                amount=_format_money(row.get("amount"), row.get("currency")),
                consensus=_as_float(row.get("consensus_anomaly_score")),
                rank=int(_as_float(row.get("_monthly_rank"), 1)),
                agreement=int(_as_float(row.get("model_agreement"))),
                occurrences=1,
            )
        )

    return AnomalyWindow(
        days=30,
        startDate=_format_date(start_date),
        endDate=_format_date(end_date),
        totalTransactions=len(window),
        anomalyTransactions=len(candidates),
        anomalies=anomalies,
    )


def _company_users(alert: AlertInfo) -> list[CompanyUser]:
    return [
        CompanyUser(
            id="jane-doe",
            initials="JD",
            name="Jane Doe",
            role="Finance manager",
            access="Corporate payments & approvals",
            account="Account3 · KK-Konto",
            activity=f"{alert.merchant} · {alert.date}",
            amount=alert.amount,
            detail=f"Anomaly rank #{alert.rank}",
            status="anomaly",
        ),
        CompanyUser(
            id="alex-morgan",
            initials="AM",
            name="Alex Morgan",
            role="Operations manager",
            access="Purchase approvals",
            account="Corporate directory access",
            activity="No flagged account activity",
            amount="No alert",
            detail="Company directory context",
            status="reference",
        ),
        CompanyUser(
            id="samira-keller",
            initials="SK",
            name="Samira Keller",
            role="Accountant",
            access="Expenses & reporting",
            account="Corporate directory access",
            activity="No flagged account activity",
            amount="No alert",
            detail="Company directory context",
            status="reference",
        ),
        CompanyUser(
            id="luca-frei",
            initials="LF",
            name="Luca Frei",
            role="Company viewer",
            access="Read-only",
            account="No linked payment account",
            activity="No transaction activity",
            amount="No alert",
            detail="Company directory context",
            status="reference",
        ),
    ]


def analyze_dataframe(
    df: pd.DataFrame,
    *,
    file_name: str,
    mode: str,
) -> AnomalyReview:
    _validate_company_account(df)

    source = df.reset_index(drop=True).copy()
    original_columns = len(source.columns)
    source["_source_row"] = source.index
    ranked = detect_anomalies(source)
    top = ranked.iloc[0]

    transaction_id = _transaction_id(top)
    merchant = _merchant(top)
    alert = AlertInfo(
        transactionId=transaction_id,
        title=_as_text(top.get("name"), "Untitled transaction"),
        merchant=merchant,
        date=_format_date(top.get("transaction_date")),
        amount=_format_money(top.get("amount"), top.get("currency")),
        baseAmount=_format_money(
            top.get("base_amount", top.get("amount")),
            top.get("base_currency", top.get("currency")),
        ),
        exchangeRate=_as_float(top.get("exchange_rate"), 1.0),
        consensus=_as_float(top.get("consensus_anomaly_score")),
        rank=int(_as_float(top.get("anomaly_rank"), 1)),
        population=len(source),
        agreement=int(_as_float(top.get("model_agreement"))),
    )

    alert_date = pd.to_datetime(top.get("transaction_date"), errors="coerce")
    recent = ranked.copy()
    recent["_sort_date"] = pd.to_datetime(
        recent["transaction_date"], errors="coerce"
    )
    if not pd.isna(alert_date):
        recent = recent[recent["_sort_date"] <= alert_date]
    recent = recent.sort_values("_sort_date", ascending=False)
    alert_window = _monthly_anomaly_window(recent, alert_date)
    ranking_end = pd.Timestamp(alert_date).normalize()
    ranking_start = ranking_end - pd.DateOffset(days=29)
    monthly_ranking = recent[
        recent["_sort_date"].between(ranking_start, ranking_end, inclusive="both")
    ].sort_values("consensus_anomaly_score", ascending=False)
    top_source_row = int(_as_float(top.get("_source_row"), 0))
    nearby = recent[
        (recent["_source_row"] != top_source_row)
        & (recent["anomaly_rank"] != alert.rank)
    ].head(4)
    transactions = [_transaction_record(top, anomaly=True)]
    transactions.extend(
        _transaction_record(row, anomaly=False)
        for _, row in nearby.iterrows()
    )

    years = pd.to_datetime(source["transaction_date"], errors="coerce").dt.year.dropna()
    if years.empty:
        period = "Unknown"
    elif years.min() == years.max():
        period = str(int(years.min()))
    else:
        period = f"{int(years.min())}–{int(years.max())}"

    matching = source[
        source["target_label"].fillna("").eq(top.get("target_label"))
        & source["transaction_date"].fillna("").eq(top.get("transaction_date"))
        & pd.to_numeric(source["amount"], errors="coerce").eq(
            _as_float(top.get("amount"))
        )
    ]

    return AnomalyReview(
        company=COMPANY,
        analysis=AnalysisInfo(
            status="completed",
            mode=mode,
            modelVersion=MODEL_VERSION,
            featureSetVersion=FEATURE_SET_VERSION,
            analyzedAt=datetime.now(timezone.utc).isoformat(),
        ),
        dataset=DatasetInfo(
            fileName=file_name,
            account=f"{EXPECTED_ACCOUNT_ID} / {EXPECTED_ACCOUNT_LABEL}",
            ownerLabel="Jane Doe",
            period=period,
            rows=len(source),
            columns=original_columns,
        ),
        alert=alert,
        scores=ScoreInfo(
            isolationForest=_as_float(top.get("isolation_score")),
            localOutlierFactor=_as_float(top.get("lof_score")),
            pcaReconstruction=_as_float(top.get("pca_score")),
        ),
        evidence=EvidenceInfo(
            matchingTransactions=len(matching),
            rankingWindowDays=30,
            rankingPopulation=len(monthly_ranking),
            rankingEntries=[
                RankingEvidenceItem(
                    transactionId=_transaction_id(row),
                    name=_as_text(row.get("name"), _merchant(row)),
                    score=_as_float(row.get("consensus_anomaly_score")),
                    date=_format_date(row.get("transaction_date")),
                    amount=_as_float(row.get("amount")),
                    currency=_as_text(row.get("currency"), "CHF"),
                    selected=_transaction_id(row) == alert.transactionId,
                )
                for _, row in monthly_ranking.head(10).iterrows()
            ],
            locationAvailable=False,
        ),
        alertWindow=alert_window,
        users=_company_users(alert),
        transactions=transactions,
    )


@lru_cache(maxsize=1)
def get_default_review() -> AnomalyReview:
    df = pd.read_csv(DEFAULT_DATASET)
    return analyze_dataframe(
        df,
        file_name=DEFAULT_DATASET.name,
        mode="snapshot",
    )


@lru_cache(maxsize=1)
def get_default_model_data() -> ModelAnalysisResponse:
    return analyze_model_data(pd.read_csv(DEFAULT_DATASET))
