from __future__ import annotations

import io

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile

from ml import detect_anomalies


app = FastAPI(
    title="Transaction Anomaly Detection ML API",
    version="1.0.0",
)


@app.get("/health")
def health() -> dict[str, str]:
    """
    Simple endpoint used to verify that the ML service is running.
    """
    return {
        "status": "ok",
    }


@app.post("/predict")
async def predict(
    file: UploadFile = File(...),
) -> dict:
    """
    Receive a CSV file, run anomaly detection
    and return ranked transactions as JSON.
    """

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="A CSV file is required.",
        )

    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported.",
        )

    try:
        content = await file.read()

        df = pd.read_csv(
            io.BytesIO(content)
        )

        result = detect_anomalies(df)

        # Convert NaN values to None so the result
        # can be safely serialized as JSON.
        clean_result = (
            result
            .astype(object)
            .where(
                pd.notna(result),
                None,
            )
        )

        transactions = clean_result.to_dict(
            orient="records"
        )

        return {
            "total_transactions": len(transactions),
            "models": [
                "Isolation Forest",
                "Local Outlier Factor",
                "PCA Reconstruction",
            ],
            "transactions": transactions,
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"ML processing failed: {exc}",
        ) from exc