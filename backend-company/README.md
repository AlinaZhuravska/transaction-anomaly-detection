# Nivo AG anomaly backend

Standalone FastAPI backend for the company-client workspace in `frontend/`.
The earlier React prototype remains in `frontend-company/`, while the integrated
Angular app reaches this service through `/company-api`.

## Included snapshots

- Account3 dataset copied unchanged from `feature/ml` at commit `436c20c`
- Isolation Forest, LOF and PCA ensemble copied from the same commit
- fixed fictional company directory for Nivo AG

The model output is relative unusualness within the submitted account history.
It is not a fraud probability or an automated fraud decision.

## Run locally

```bash
cd backend-company
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

Windows PowerShell activation:

```powershell
.venv\Scripts\Activate.ps1
```

API documentation is available at `http://localhost:8001/docs`.

## Endpoints

- `GET /health`
- `GET /api/model/status`
- `GET /api/anomalies/default` — cached analysis of the included Account3 snapshot
- `POST /api/anomalies/upload` — live analysis of an uploaded Account3 CSV

The upload endpoint accepts a CSV up to 5 MB. This isolated corporate frontend
rejects datasets that do not contain Account3.

## CORS

Local Vite origins are allowed by default. Override them when needed:

```bash
NIVO_CORS_ORIGINS=http://localhost:5173,http://localhost:4173
```

## Test

```bash
pytest
```
