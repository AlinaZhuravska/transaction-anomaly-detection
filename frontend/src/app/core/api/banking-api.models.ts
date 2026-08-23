export type CurrencyCode = 'CHF' | 'EUR' | 'USD';
export type PulsePeriod = 'month' | '30d' | '90d';
export type RiskLevel = 'normal' | 'unusual' | 'high';

export interface MoneyDto {
  readonly currency: CurrencyCode;
  readonly valueMinor: number;
}

export interface UserSummaryDto {
  readonly id: string;
  readonly firstName: string;
  readonly timezone: string;
  readonly locale: string;
}

export interface PulseDistributionDto {
  readonly normal: number;
  readonly unusual: number;
  readonly high: number;
}

export interface PulseDto {
  readonly score: number;
  readonly status: RiskLevel;
  readonly updatedAt: string;
  readonly distribution: PulseDistributionDto;
}

export interface TransactionListItemDto {
  readonly id: string;
  readonly accountId: string;
  readonly merchantName: string;
  readonly category: string;
  readonly iconKey: 'bag' | 'car' | 'music' | 'transfer' | 'travel' | 'generic';
  readonly amount: MoneyDto;
  readonly direction: 'debit' | 'credit';
  readonly bookedAt: string;
  readonly status: 'pending' | 'completed' | 'reversed';
  readonly attention?: {
    readonly score: number;
    readonly level: Exclude<RiskLevel, 'normal'>;
    readonly reason: string;
  };
}

export interface DashboardDto {
  readonly user: UserSummaryDto;
  readonly period: PulsePeriod;
  readonly totalBalance: MoneyDto;
  readonly pulse: PulseDto;
  readonly attentionTransactions: readonly TransactionListItemDto[];
}

export interface AccountDto {
  readonly id: string;
  readonly name: string;
  readonly type: 'current' | 'savings' | 'multi_currency';
  readonly maskedIban: string;
  readonly primaryCurrency: CurrencyCode;
  readonly currentBalance: MoneyDto;
  readonly availableBalance: MoneyDto;
  readonly description: string;
  readonly interestRatePercent?: number;
  readonly supportedCurrencies?: readonly CurrencyCode[];
}

export interface CashFlowDto {
  readonly accountId: string;
  readonly period: string;
  readonly income: MoneyDto;
  readonly spending: MoneyDto;
  readonly retained: MoneyDto;
  readonly retainedPercentage: number;
}

export interface TransactionFactorDto {
  readonly type: 'amount' | 'merchant' | 'location' | 'time';
  readonly result: string;
  readonly description: string;
  readonly detail: string;
  readonly unusual: boolean;
}

export interface TransactionDetailDto extends TransactionListItemDto {
  readonly location: {
    readonly city?: string;
    readonly countryCode?: string;
    readonly channel: 'physical' | 'online';
  };
  readonly anomaly: {
    readonly score: number;
    readonly level: Exclude<RiskLevel, 'normal'>;
    readonly label: string;
    readonly explanation: string;
    readonly factors: readonly TransactionFactorDto[];
  };
  readonly userDecision: 'pending' | 'recognized' | 'unrecognized';
}

export interface DailyActivitySummaryDto {
  readonly date: string;
  readonly userId: string;
  readonly headline: string;
  readonly narrative: string;
  readonly pulse: PulseDto;
  readonly reviewedSpending: MoneyDto;
  readonly highlightedTransactionIds: readonly string[];
  readonly topCategory: {
    readonly name: string;
    readonly amount: MoneyDto;
  };
  readonly insight: {
    readonly type: 'subscription_price_change';
    readonly title: string;
    readonly description: string;
    readonly subscriptionId: string;
  };
}

export interface SubscriptionDto {
  readonly id: string;
  readonly merchantName: string;
  readonly planName?: string;
  readonly iconKey: string;
  readonly currentAmount: MoneyDto;
  readonly previousAmount?: MoneyDto;
  readonly billingCycle: 'monthly' | 'yearly';
  readonly nextRenewalAt: string;
  readonly status: 'active' | 'changed' | 'upcoming' | 'cancelled';
  readonly paymentAccountId: string;
  readonly detectedPriceChangePercentage?: number;
  readonly detectedPaymentCountLast12Months: number;
}

export interface SubscriptionSummaryDto {
  readonly monthlyTotal: MoneyDto;
  readonly monthlyChange: MoneyDto;
  readonly activeCount: number;
  readonly priceChangeCount: number;
  readonly nextRenewalSubscriptionId: string;
  readonly subscriptions: readonly SubscriptionDto[];
}

export interface SavingsOptionDto {
  readonly type: 'cancel' | 'pause' | 'keep';
  readonly label: string;
  readonly monthlySaving: MoneyDto;
  readonly yearlySaving: MoneyDto;
  readonly projectedMonthlySubscriptionTotal: MoneyDto;
}

export interface SubscriptionRecommendationDto {
  readonly id: string;
  readonly subscriptionId: string;
  readonly generatedAt: string;
  readonly source: 'transaction_history';
  readonly confidencePercentage: number;
  readonly reason: string;
  readonly evidence: readonly {
    readonly label: string;
    readonly value: string;
    readonly detail: string;
  }[];
  readonly options: readonly SavingsOptionDto[];
}

export interface TransactionDecisionRequestDto {
  readonly decision: 'recognized' | 'unrecognized';
}

export interface TransactionDecisionResponseDto {
  readonly transactionId: string;
  readonly decision: TransactionDecisionRequestDto['decision'];
  readonly recordedAt: string;
  readonly caseId?: string;
  readonly cardStatus?: 'active' | 'temporarily_frozen';
  readonly reviewStatus?: 'not_required' | 'in_progress';
}
