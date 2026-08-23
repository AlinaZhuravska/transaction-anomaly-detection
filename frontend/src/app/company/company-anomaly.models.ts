export type CompanyView = 'overview' | 'accounts' | 'transactions' | 'anomaly' | 'model';
export type ReviewStatus = 'reference' | 'anomaly' | 'settled';

export interface MlHealthDto {
  readonly status: string;
  readonly version: string;
}

export interface MlPredictionRequestDto {
  readonly transactionId: string;
  readonly accountId: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly merchantName: string;
  readonly category: string;
  readonly bookedAt: string;
  readonly location: {
    readonly city: string | null;
    readonly countryCode: string | null;
    readonly channel: 'physical' | 'online';
  };
  readonly context: {
    readonly typicalAmountMinor: number | null;
    readonly previousRecurringAmountMinor: number | null;
    readonly verifiedMerchantCount: number;
    readonly locationDistanceKm: number | null;
    readonly usualLocationRadiusKm: number | null;
  };
}

export interface MlPredictionFactorDto {
  readonly type: 'amount' | 'merchant' | 'location' | 'time';
  readonly result: string;
  readonly description: string;
  readonly detail: string;
  readonly unusual: boolean;
}

export interface MlPredictionResponseDto {
  readonly transactionId: string;
  readonly score: number;
  readonly level: 'normal' | 'unusual' | 'high';
  readonly label: string;
  readonly explanation: string;
  readonly factors: readonly MlPredictionFactorDto[];
  readonly modelVersion: string;
  readonly predictedAt: string;
}

export interface CompanyUserDto {
  readonly id: string;
  readonly initials: string;
  readonly name: string;
  readonly role: string;
  readonly access: string;
  readonly account: string;
  readonly activity: string;
  readonly amount: string;
  readonly detail: string;
  readonly status: ReviewStatus;
}

export interface CompanyTransactionDto {
  readonly id: string;
  readonly title: string;
  readonly type: 'expense' | 'income' | 'transfer';
  readonly source: string;
  readonly target: string;
  readonly date: string;
  readonly amount: string;
  readonly baseAmount: string;
  readonly status: ReviewStatus;
}

export interface CompanyAnomalyReviewDto {
  readonly company: {
    readonly name: string;
    readonly bankAdministrator: string;
    readonly affectedUser: string;
    readonly account: string;
  };
  readonly analysis: {
    readonly status: 'completed';
    readonly mode: 'snapshot' | 'live';
    readonly modelVersion: string;
    readonly featureSetVersion: string;
    readonly analyzedAt: string;
  };
  readonly dataset: {
    readonly fileName: string;
    readonly account: string;
    readonly ownerLabel: string;
    readonly period: string;
    readonly rows: number;
    readonly columns: number;
  };
  readonly alert: {
    readonly transactionId: string;
    readonly title: string;
    readonly merchant: string;
    readonly date: string;
    readonly amount: string;
    readonly baseAmount: string;
    readonly exchangeRate: number;
    readonly consensus: number;
    readonly rank: number;
    readonly population: number;
    readonly agreement: number;
  };
  readonly scores: {
    readonly isolationForest: number;
    readonly localOutlierFactor: number;
    readonly pcaReconstruction: number;
  };
  readonly evidence: {
    readonly matchingTransactions: number;
    readonly rankingWindowDays: number;
    readonly rankingPopulation: number;
    readonly rankingEntries: readonly {
      readonly transactionId: string;
      readonly name: string;
      readonly score: number;
      readonly date: string;
      readonly amount: number;
      readonly currency: string;
      readonly selected: boolean;
    }[];
    readonly locationAvailable: boolean;
  };
  readonly alertWindow: {
    readonly days: number;
    readonly startDate: string;
    readonly endDate: string;
    readonly totalTransactions: number;
    readonly anomalyTransactions: number;
    readonly anomalies: readonly {
      readonly transactionId: string;
      readonly title: string;
      readonly merchant: string;
      readonly date: string;
      readonly amount: string;
      readonly consensus: number;
      readonly rank: number;
      readonly agreement: number;
      readonly occurrences: number;
    }[];
  };
  readonly users: readonly CompanyUserDto[];
  readonly transactions: readonly CompanyTransactionDto[];
}
