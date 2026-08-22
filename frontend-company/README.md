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
```

Without that variable, the app keeps the same built-in model snapshot. No result
is presented as a fraud probability or automated fraud decision.

## Backend integration

On startup the client requests:

```text
GET {VITE_ANOMALY_API_BASE_URL}/api/anomalies/default
```

For a new analysis the client sends:

```text
POST {VITE_ANOMALY_API_BASE_URL}/api/anomalies/upload
form field: file
```

The response must match the `AnomalyReview` interface in `src/anomaly-data.ts`. This boundary keeps the review UI independent from the anomaly-model implementation and lets the backend replace the demo fixture later.

## Validation

```bash
npm run build
```
