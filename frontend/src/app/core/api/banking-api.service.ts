import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BANKING_API_BASE_URL } from './api-config';
import {
  AccountDto,
  CashFlowDto,
  DailyActivitySummaryDto,
  DashboardDto,
  PulsePeriod,
  SubscriptionRecommendationDto,
  SubscriptionSummaryDto,
  TransactionDecisionRequestDto,
  TransactionDecisionResponseDto,
  TransactionDetailDto,
  TransactionListItemDto,
} from './banking-api.models';

@Injectable({ providedIn: 'root' })
export class BankingApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(BANKING_API_BASE_URL);

  getDashboard(period: PulsePeriod): Observable<DashboardDto> {
    return this.http.get<DashboardDto>(`${this.baseUrl}/dashboard`, {
      params: new HttpParams().set('period', period),
    });
  }

  getAccounts(): Observable<readonly AccountDto[]> {
    return this.http.get<readonly AccountDto[]>(`${this.baseUrl}/accounts`);
  }

  getAccountTransactions(accountId: string): Observable<readonly TransactionListItemDto[]> {
    return this.http.get<readonly TransactionListItemDto[]>(
      `${this.baseUrl}/accounts/${encodeURIComponent(accountId)}/transactions`,
    );
  }

  getAccountCashFlow(accountId: string, period: string): Observable<CashFlowDto> {
    return this.http.get<CashFlowDto>(
      `${this.baseUrl}/accounts/${encodeURIComponent(accountId)}/cash-flow`,
      { params: new HttpParams().set('period', period) },
    );
  }

  getDailyActivitySummary(date: string): Observable<DailyActivitySummaryDto> {
    return this.http.get<DailyActivitySummaryDto>(`${this.baseUrl}/activity-summary`, {
      params: new HttpParams().set('date', date),
    });
  }

  getTransaction(transactionId: string): Observable<TransactionDetailDto> {
    return this.http.get<TransactionDetailDto>(
      `${this.baseUrl}/transactions/${encodeURIComponent(transactionId)}`,
    );
  }

  submitTransactionDecision(
    transactionId: string,
    request: TransactionDecisionRequestDto,
  ): Observable<TransactionDecisionResponseDto> {
    return this.http.post<TransactionDecisionResponseDto>(
      `${this.baseUrl}/transactions/${encodeURIComponent(transactionId)}/decision`,
      request,
    );
  }

  getSubscriptions(): Observable<SubscriptionSummaryDto> {
    return this.http.get<SubscriptionSummaryDto>(`${this.baseUrl}/subscriptions`);
  }

  getSubscriptionRecommendation(subscriptionId: string): Observable<SubscriptionRecommendationDto> {
    return this.http.get<SubscriptionRecommendationDto>(
      `${this.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}/recommendation`,
    );
  }

  getStatementDownloadUrl(accountId: string, month: string): string {
    const encodedAccountId = encodeURIComponent(accountId);
    const encodedMonth = encodeURIComponent(month);
    return `${this.baseUrl}/accounts/${encodedAccountId}/statements/${encodedMonth}`;
  }
}
