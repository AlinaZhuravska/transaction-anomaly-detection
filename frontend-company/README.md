# Company Anomaly Review Frontend

Alternative standalone frontend for the Bern hackathon anomaly-detection flow. It is intentionally isolated from the existing `frontend/` application.

## Product flow

1. Administrator receives a company-level alert.
2. Administrator opens the company directory and sees the affected user first.
3. Administrator reviews the affected account's recent transactions.
4. Administrator opens the highlighted anomaly and sees model evidence.

The demo uses the real model result for `jeanine_2025_Account3_2025.csv`: 261 transactions, 15 fields, with `Apartment in Vesterboro, AirBnB` ranked #1 by the three-detector ensemble. Company-directory names and roles are UI fixtures joined through `account_id`.

## Run locally

```bash
npm install
npm run dev
```

Create `.env.local` only when a backend is available:

```bash
VITE_ANOMALY_API_BASE_URL=http://localhost:8000
```

Without that variable, CSV upload runs in demo mode and keeps the built-in model result.

## Backend integration

The client sends a multipart request to:

```text
POST {VITE_ANOMALY_API_BASE_URL}/api/anomalies/upload
form field: file
```

The response must match the `AnomalyReview` interface in `src/anomaly-data.ts`. This boundary keeps the review UI independent from the anomaly-model implementation and lets the backend replace the demo fixture later.

## Validation

```bash
npm run build
```
