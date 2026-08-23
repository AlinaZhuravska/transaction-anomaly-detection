# Financial Decision Radar — MVP backend

FastAPI backend for a Swiss SME liquidity demo. It reads PostFinance-style CSV
transactions, normalizes multiple accounts, detects recurring cash flows, builds
a 30/60/90-day forecast and returns at most three evidence-based Decision Cards.
It also exposes the internal transaction anomaly API consumed by the Java
banking backend.

The MVP uses transparent statistical rules instead of a trained black-box model:

- median recurrence interval and tolerance for expected payments;
- robust median/MAD amounts for the `p10`/`p50`/`p90` forecast band;
- comparison of the newest recurring expense with its historical baseline;
- deterministic what-if recalculation.

No endpoint labels a transaction as fraud, predicts bankruptcy or executes a
payment. Recommendations are options for the user to review.

## Run locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open `http://localhost:8000/docs` for the interactive API documentation.

Alternatively run the Python service with Docker from the repository root:

```bash
docker build -t pulse-bank-ml backend
docker run --rm -p 8000:8000 pulse-bank-ml
```

## Data

The included `data/sample_transactions.csv` uses these headers:

```text
name,type,source_id,source_label,target_id,target_label,transaction_date,value_date,amount,currency,status,exchange_rate,base_amount,base_currency,description
```

To use the Jeanine data, place these files in `backend/data/`:

- `jeanine_2025_Account1_2025.csv`
- `jeanine_2025_Account3_2025.csv`

They are automatically combined. Transfers between account IDs beginning with
`Account` are marked as internal and do not change the consolidated balance.
Alternatively upload one or more CSV files to `POST /api/v1/transactions/import`.

## Main endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `POST` | `/predict` | Score one transaction and return explainable anomaly factors |
| `GET` | `/api/v1/dashboard` | Default 90-day dashboard payload |
| `POST` | `/api/v1/analysis` | Recalculate horizon, balance and buffer |
| `POST` | `/api/v1/scenarios/simulate` | Compare original and what-if forecasts |
| `POST` | `/api/v1/transactions/import` | Replace in-memory data with uploaded CSVs |

Example analysis:

```bash
curl -X POST http://localhost:8000/api/v1/analysis \
  -H 'Content-Type: application/json' \
  -d '{"as_of_date":"2026-08-21","horizon_days":90,"current_balance":46800,"liquidity_buffer":15000}'
```

Example transaction prediction:

```bash
curl -X POST http://localhost:8000/predict \
  -H 'Content-Type: application/json' \
  -d '{
    "transactionId":"apple-store",
    "accountId":"everyday",
    "amountMinor":148000,
    "currency":"CHF",
    "merchantName":"Apple Store",
    "category":"Electronics",
    "bookedAt":"2026-08-22T14:32:00+02:00",
    "location":{"city":"Zürich","countryCode":"CH","channel":"physical"},
    "context":{
      "typicalAmountMinor":24300,
      "verifiedMerchantCount":3,
      "locationDistanceKm":0,
      "usualLocationRadiusKm":8
    }
  }'
```

The reference predictor lives in `app/services/anomaly.py`. Replace its scoring
implementation with a trained model while retaining the request and response
models in `app/prediction_models.py`; the Java and Angular contracts then remain
unchanged.

## Tests

```bash
cd backend
pytest
```

Run only the anomaly endpoint tests with:

```bash
pytest tests/test_prediction.py
```
