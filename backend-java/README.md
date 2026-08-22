# Pulse Bank Java API

Spring Boot backend matching the DTOs and URLs in the Angular
`BankingApiService`. Transaction anomaly analysis is requested from the Python
FastAPI service in `../backend` and mapped back into the Angular DTO contract.

## Requirements

- Java 25
- Maven 3.6.3 or newer

## Run

Start the Python ML service first:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Or start FastAPI with Docker from the repository root:

```bash
docker build -t pulse-bank-ml backend
docker run --rm -p 8000:8000 pulse-bank-ml
```

Then start Java in a second terminal:

```bash
cd backend-java
mvn spring-boot:run
```

The API starts on `http://localhost:8080`.

In a third terminal, run Angular:

```bash
cd frontend
pnpm install
pnpm start
```

The Angular development proxy forwards `/api` and `/health` requests from port
4200 to the Java API on port 8080.

The complete request path is:

```text
Angular :4200 → Java :8080 → FastAPI /predict :8000
```

### ML configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `BANKING_ML_ENABLED` | `true` | Enable Python predictions |
| `BANKING_ML_BASE_URL` | `http://localhost:8000` | FastAPI base URL |
| `BANKING_ML_TIMEOUT` | `2s` | Connection and response timeout |

If FastAPI is unavailable or rejects a request, Java logs the failure and uses
the existing Java analysis so the customer-facing API remains available. A
successful prediction is cached per transaction for the lifetime of the Java
process.

## Test

```bash
cd backend-java
mvn test
```

## Endpoints

| Method | Endpoint |
| --- | --- |
| GET | `/health` |
| GET | `/api/v1/dashboard?period=month\|30d\|90d` |
| GET | `/api/v1/accounts` |
| GET | `/api/v1/accounts/{accountId}/transactions` |
| GET | `/api/v1/accounts/{accountId}/cash-flow?period=YYYY-MM` |
| GET | `/api/v1/activity-summary?date=YYYY-MM-DD` |
| GET | `/api/v1/transactions/{transactionId}` |
| POST | `/api/v1/transactions/{transactionId}/decision` |
| GET | `/api/v1/subscriptions` |
| GET | `/api/v1/subscriptions/{subscriptionId}/recommendation` |
| GET | `/api/v1/accounts/{accountId}/statements/{YYYY-MM}` |

Example decision request:

```json
{
  "decision": "recognized"
}
```

Money uses integer minor units. For example, `148000` represents
`CHF 1,480.00`. Timestamps use ISO 8601.

Account and transaction history currently use deterministic in-memory demo
data. Replace `BankingDataService` with repositories and persistent storage
without changing the controller or Python prediction contracts when production
data becomes available.
