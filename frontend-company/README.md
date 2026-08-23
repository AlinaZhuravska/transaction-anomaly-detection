# Company Anomaly Review Frontend

Alternative standalone frontend for the Bern hackathon anomaly-detection flow. It is intentionally isolated from the existing `frontend/` application.

## Product flow

1. Administrator receives a company-level alert.
2. Administrator opens the company directory and sees the affected user first.
3. Administrator reviews the affected account's recent transactions.
4. Administrator opens the highlighted anomaly and sees model evidence.

The demo uses the current model snapshot for `jeanine_2025_Account3_2025.csv`:
261 transactions and 15 source fields. The copied three-detector ensemble ranks a
CHF 1,766.50 Swiss Intl. Airlines transaction first, with agreement from 2 of 3
models. Company-directory names and roles are fictional UI metadata joined
through `account_id`.

## Run locally

```bash
npm install
npm run dev
```

Create `.env.local` only when a backend is available:

```bash
VITE_ANOMALY_API_BASE_URL=http://localhost:8001
VITE_ML_API_BASE_URL=http://localhost:8000
```

`VITE_ANOMALY_API_BASE_URL` supports the existing company-review snapshot.
`VITE_ML_API_BASE_URL` points to the CSV anomaly-analysis service and defaults to
`http://localhost:8000`. No result is presented as a fraud probability or
automated fraud decision.

## Backend integration

On startup the client requests:

```text
GET {VITE_ANOMALY_API_BASE_URL}/api/anomalies/default
```

For a new analysis the client sends:

```text
POST {VITE_ML_API_BASE_URL}/predict
form field: file
```

The response must match the `MlAnalysisResponse` interface in
`src/anomaly-data.ts`: `total_transactions`, `models`, and the complete
`transactions` array. The UI calculates its KPIs and review queue from this
response, while preserving every returned transaction internally.

## Validation

```bash
npm run build
```
