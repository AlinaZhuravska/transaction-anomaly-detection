# Pulse Bank backend integration

The Angular application is prepared to call a REST API under `/api/v1`.

## Frontend integration files

- `src/app/core/api/banking-api.models.ts`: shared request and response contracts.
- `src/app/core/api/banking-api.service.ts`: typed HTTP methods used by Angular components.
- `src/app/core/api/api-config.ts`: configurable API base URL. It defaults to `/api/v1`.
- `seed-data.json`: backend-ready development data matching the current screens.

## Required endpoints

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/v1/dashboard?period=month\|30d\|90d` | `DashboardDto` |
| GET | `/api/v1/accounts` | `AccountDto[]` |
| GET | `/api/v1/accounts/:accountId/transactions` | `TransactionListItemDto[]` |
| GET | `/api/v1/accounts/:accountId/cash-flow?period=YYYY-MM` | `CashFlowDto` |
| GET | `/api/v1/activity-summary?date=YYYY-MM-DD` | `DailyActivitySummaryDto` |
| GET | `/api/v1/transactions/:transactionId` | `TransactionDetailDto` |
| POST | `/api/v1/transactions/:transactionId/decision` | `TransactionDecisionResponseDto` |
| GET | `/api/v1/subscriptions` | `SubscriptionSummaryDto` |
| GET | `/api/v1/subscriptions/:subscriptionId/recommendation` | `SubscriptionRecommendationDto` |
| GET | `/api/v1/accounts/:accountId/statements/:month` | PDF or file stream |

## Data rules

- Monetary values use integer minor units. `148000` means CHF 1,480.00.
- Dates and timestamps use ISO 8601. Store timestamps in UTC and include the user timezone separately.
- The authenticated user is resolved by the backend session or access token; never trust a user ID supplied by the browser.
- Only return masked account and card identifiers unless the user explicitly requests sensitive details through an authenticated flow.
- `iconKey`, status, and risk level are stable enum values. SVG and presentation styling remain in Angular.
- Subscription recommendations use `source: "transaction_history"`. They must not claim knowledge of third-party app usage.
- An unrecognized-transaction screen may only claim a card was frozen when the decision response confirms `cardStatus: "temporarily_frozen"`.

## Switching the API URL

Override `BANKING_API_BASE_URL` in `app.config.ts` when the API is hosted on a different origin:

```ts
{ provide: BANKING_API_BASE_URL, useValue: 'https://api.example.com/v1' }
```

For local development, proxy `/api` to the backend to avoid CORS configuration in the browser.
