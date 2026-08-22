# Pulse Bank Java API

Spring Boot backend matching the DTOs and URLs in the Angular
`BankingApiService`. The existing Python forecast backend remains available in
`../backend` and is not modified by this module.

## Requirements

- Java 25
- Maven 3.6.3 or newer

## Run

```bash
cd backend-java
mvn spring-boot:run
```

The API starts on `http://localhost:8080`.

In a second terminal, run Angular:

```bash
cd frontend
pnpm install
pnpm start
```

The Angular development proxy forwards `/api` and `/health` requests from port
4200 to the Java API on port 8080.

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

The service currently uses deterministic in-memory demo data. Replace
`BankingDataService` with repositories and persistent storage without changing
the controller contracts when production data becomes available.
