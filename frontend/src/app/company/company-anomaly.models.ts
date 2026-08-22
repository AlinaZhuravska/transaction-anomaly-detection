export type CompanyView = 'overview' | 'accounts' | 'transactions' | 'anomaly' | 'model';
export type ReviewStatus = 'reference' | 'anomaly' | 'settled';
export type AccountKind = 'private' | 'corporate';

export interface MlTransactionDto {
  readonly name: string | null;
  readonly type: string | null;
  readonly source_id: string | null;
  readonly source_label: string | null;
  readonly target_id: string | null;
  readonly target_label: string | null;
  readonly transaction_date: string | null;
  readonly value_date: string | null;
  readonly amount: number | null;
  readonly currency: string | null;
  readonly status: string | null;
  readonly exchange_rate: number | null;
  readonly base_amount: number | null;
  readonly base_currency: string | null;
  readonly description: string | null;
  readonly isolation_score: number | null;
  readonly lof_score: number | null;
  readonly pca_score: number | null;
  readonly consensus_anomaly_score: number | null;
  readonly model_agreement: number | null;
  readonly anomaly_rank: number | null;
  readonly is_anomaly: boolean;
  readonly anomaly_reasons: readonly string[] | null;
  readonly anomaly_description: string | null;
}

export interface MlAnalysisResponseDto {
  readonly total_transactions: number;
  readonly models: readonly string[];
  readonly transactions: readonly MlTransactionDto[];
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
