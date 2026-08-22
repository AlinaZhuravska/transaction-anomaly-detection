export type CompanyView = 'overview' | 'accounts' | 'transactions' | 'anomaly';
export type ReviewStatus = 'reference' | 'anomaly' | 'settled';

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
    readonly topConsensusScores: readonly number[];
    readonly locationAvailable: boolean;
  };
  readonly users: readonly CompanyUserDto[];
  readonly transactions: readonly CompanyTransactionDto[];
}
