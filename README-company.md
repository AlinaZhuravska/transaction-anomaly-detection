# Pulse Bank — Company Anomaly Review

Pulse Bank is a hackathon prototype for reviewing unusual banking transactions.
It combines an explainable anomaly-detection pipeline with a human-in-the-loop
company account workflow. The system highlights transactions for investigation;
it does **not** determine fraud or execute banking decisions.

## Demo scenario

- Company: **Nivo AG**
- Bank administrator: **Jeanine Keller**
- Affected company user: **Jane Doe**
- Corporate account: **Account3 · KK-Konto**
- Highlighted transaction: **Swiss Intl. Airlines · CHF 1,766.50**
- Model result: **consensus 0.994 · rank #1 of 261 · agreement 2/3**

Company and user identities are fictional UI metadata. Transaction rows are
derived from the included Account3 CSV snapshot.

## Repository map

| Branch | Main implementation | Purpose |
|---|---|---|
| `feature/ux-re` | React/Vite `frontend-company/` + FastAPI `backend-company/` | Standalone company anomaly-review flow |
| `develop` | Angular `frontend/` + Spring Boot `backend-java/` + Python services | Integrated Pulse Bank client workspace |
| `feature/ml` | FastAPI + scikit-learn under `backend/app/ml/` | Latest multi-account ML source and tests |

The standalone company backend contains an immutable copy of ML commit
`436c20c`. It uses 12 behavioural features and accepts Account3 data only. The
latest `feature/ml` branch adds a 13th recurrence feature and supports both
Account1 and Account3 independently.

> **Integration note:** `develop` currently sends a JSON transaction request to
> `/predict`, while the latest `feature/ml` endpoint accepts a CSV upload. An
> adapter or shared API contract is required before replacing the current ML
> service directly.

## Anomaly-detection model

The standalone backend runs an **unsupervised three-model ensemble** on the
submitted Account3 transaction history. It is fitted during each analysis and
does not require labelled fraud examples or a pre-trained model file.

The preprocessing pipeline infers the account being analysed, normalizes the
counterparty regardless of transaction direction, fills missing numerical
values with the median and applies `RobustScaler`. Each transaction is
represented by 12 behavioural features:

- transaction amount on a logarithmic scale;
- amount relative to the usual value for the counterparty and transaction type;
- counterparty frequency, daily activity and same-counterparty daily activity;
- cyclical month, weekday and day-of-month encodings.

| Detector | What it identifies |
|---|---|
| Isolation Forest | Transactions that are easier to isolate from the overall dataset |
| Local Outlier Factor | Transactions that differ from their nearest behavioural neighbours |
| PCA reconstruction | Transactions that do not fit the dataset's main statistical structure |

Because the detectors produce different raw scales, their results are converted
to percentile scores from `0` to `1`. The final `consensus_anomaly_score` is the
median of the three percentile scores. `model_agreement` shows how many models
place the transaction in their own top 10% most unusual results, and
`anomaly_rank` orders all transactions from the most to the least unusual.

These values describe **relative unusualness within the uploaded account
history**. They are not fraud probabilities and must support, rather than
replace, review by a bank administrator.

## Run the standalone demo

Backend — terminal 1:

```bash
cd backend-company
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend — terminal 2:

```bash
cd frontend-company
npm install
VITE_ANOMALY_API_BASE_URL=http://127.0.0.1:8000 npm run dev -- --host 0.0.0.0 --port 5173
```

Open `http://localhost:5173`. API documentation is available at
`http://localhost:8000/docs`.

## Main company API

- `GET /health`
- `GET /api/model/status`
- `GET /api/anomalies/default`
- `POST /api/anomalies/upload`

## Validation

```bash
cd backend-company
source .venv/bin/activate
pytest

cd ../frontend-company
npm run build
```

## Design

[Open the Pulse Bank Figma prototype](https://www.figma.com/design/Ya6x87NjBicYPclFYHGsID/Anomaly-Detection?node-id=80-192)

More details: [frontend setup](frontend-company/README.md) ·
[backend and API](backend-company/README.md)
