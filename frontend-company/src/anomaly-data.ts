export type ViewId = "overview" | "accounts" | "transactions" | "anomaly";

export type ReviewStatus = "reference" | "anomaly" | "settled";

export type AccountKind = "private" | "corporate";

export interface MlTransaction {
  name: string | null;
  type: string | null;
  source_id: string | null;
  source_label: string | null;
  target_id: string | null;
  target_label: string | null;
  transaction_date: string | null;
  value_date: string | null;
  amount: number | null;
  currency: string | null;
  status: string | null;
  exchange_rate: number | null;
  base_amount: number | null;
  base_currency: string | null;
  description: string | null;
  isolation_score: number | null;
  lof_score: number | null;
  pca_score: number | null;
  consensus_anomaly_score: number | null;
  model_agreement: number | null;
  anomaly_rank: number | null;
  is_anomaly: boolean;
  anomaly_reasons: string[] | null;
  anomaly_description: string | null;
}

export interface MlAnalysisResponse {
  total_transactions: number;
  models: string[];
  transactions: MlTransaction[];
}

export interface CompanyUser {
  id: string;
  initials: string;
  name: string;
  role: string;
  access: string;
  account: string;
  activity: string;
  amount: string;
  detail: string;
  status: ReviewStatus;
}

export interface TransactionRecord {
  id: string;
  title: string;
  type: "expense" | "income" | "transfer";
  source: string;
  target: string;
  date: string;
  amount: string;
  baseAmount: string;
  status: ReviewStatus;
}

export interface AnomalyReview {
  company: {
    name: string;
    bankAdministrator: string;
    affectedUser: string;
    account: string;
  };
  analysis: {
    status: "completed";
    mode: "snapshot" | "live";
    modelVersion: string;
    featureSetVersion: string;
    analyzedAt: string;
  };
  dataset: {
    fileName: string;
    account: string;
    ownerLabel: string;
    period: string;
    rows: number;
    columns: number;
  };
  alert: {
    transactionId: string;
    title: string;
    merchant: string;
    date: string;
    amount: string;
    baseAmount: string;
    exchangeRate: number;
    consensus: number;
    rank: number;
    population: number;
    agreement: number;
  };
  scores: {
    isolationForest: number;
    localOutlierFactor: number;
    pcaReconstruction: number;
  };
  evidence: {
    matchingTransactions: number;
    topConsensusScores: number[];
    locationAvailable: boolean;
  };
  users: CompanyUser[];
  transactions: TransactionRecord[];
}

export const anomalyReview: AnomalyReview = {
  company: {
    name: "Nivo AG",
    bankAdministrator: "Jeanine Keller",
    affectedUser: "Jane Doe",
    account: "Account3 · KK-Konto",
  },
  analysis: {
    status: "completed",
    mode: "snapshot",
    modelVersion: "feature-ml@436c20c",
    featureSetVersion: "behavioral-12-v1",
    analyzedAt: "2026-08-22T00:00:00Z",
  },
  dataset: {
    fileName: "jeanine_2025_Account3_2025.csv",
    account: "Account3 / KK-Konto",
    ownerLabel: "Jane Doe",
    period: "2025",
    rows: 261,
    columns: 15,
  },
  alert: {
    transactionId: "tx-2025-09-18-swiss-intl-airlines-184",
    title: "Swiss Intl. Airlines 2025-09-18",
    merchant: "Swiss Intl. Airlines",
    date: "18 Sep 2025",
    amount: "CHF 1,766.50",
    baseAmount: "CHF 1,766.50",
    exchangeRate: 1,
    consensus: 0.9942528735632183,
    rank: 1,
    population: 261,
    agreement: 2,
  },
  scores: {
    isolationForest: 0.9942528735632183,
    localOutlierFactor: 0.9942528735632183,
    pcaReconstruction: 0.06321839080459771,
  },
  evidence: {
    matchingTransactions: 4,
    topConsensusScores: [
      0.9942528735632183,
      0.9942528735632183,
      0.9942528735632183,
      0.9942528735632183,
      0.9712643678160919,
      0.9712643678160919,
      0.9712643678160919,
      0.9712643678160919,
      0.946360153256705,
      0.9386973180076629,
    ],
    locationAvailable: false,
  },
  users: [
    {
      id: "jane-doe",
      initials: "JD",
      name: "Jane Doe",
      role: "Finance manager",
      access: "Corporate payments & approvals",
      account: "Account3 · KK-Konto",
      activity: "Swiss Intl. Airlines · 18 Sep 2025",
      amount: "CHF 1,766.50",
      detail: "Anomaly rank #1",
      status: "anomaly",
    },
    {
      id: "alex-morgan",
      initials: "AM",
      name: "Alex Morgan",
      role: "Operations manager",
      access: "Purchase approvals",
      account: "Corporate directory access",
      activity: "No flagged account activity",
      amount: "No alert",
      detail: "Company directory context",
      status: "reference",
    },
    {
      id: "samira-keller",
      initials: "SK",
      name: "Samira Keller",
      role: "Accountant",
      access: "Expenses & reporting",
      account: "Corporate directory access",
      activity: "No flagged account activity",
      amount: "No alert",
      detail: "Company directory context",
      status: "reference",
    },
    {
      id: "luca-frei",
      initials: "LF",
      name: "Luca Frei",
      role: "Company viewer",
      access: "Read-only",
      account: "No linked payment account",
      activity: "No transaction activity",
      amount: "No alert",
      detail: "Company directory context",
      status: "reference",
    },
  ],
  transactions: [
    {
      id: "tx-2025-09-18-swiss-intl-airlines-184",
      title: "Swiss Intl. Airlines 2025-09-18",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Swiss Intl. Airlines",
      date: "18 Sep 2025",
      amount: "CHF 1,766.50",
      baseAmount: "CHF 1,766.50",
      status: "anomaly",
    },
    {
      id: "tx-2025-09-18-swiss-intl-airlines-191",
      title: "Swiss Intl. Airlines 2025-09-18 #8",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Swiss Intl. Airlines",
      date: "18 Sep 2025",
      amount: "CHF 98.00",
      baseAmount: "CHF 98.00",
      status: "settled",
    },
    {
      id: "tx-2025-09-18-paypal-183",
      title: "Paypal 2025-09-18",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Paypal",
      date: "18 Sep 2025",
      amount: "CHF 67.00",
      baseAmount: "CHF 67.00",
      status: "settled",
    },
    {
      id: "tx-2025-09-18-amazon-182",
      title: "Bestellung Amazon 2",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Amazon",
      date: "18 Sep 2025",
      amount: "EUR 134.68",
      baseAmount: "CHF 134.68",
      status: "settled",
    },
    {
      id: "tx-2025-09-18-kk-konto-193",
      title: "MANDARIN ORIENTAL LV LAS VEGAS NV 2025-09-18 #2",
      type: "income",
      source: "MANDARIN_ORIENTAL_LV_LAS_VEGAS_NV · Mandarin Oriental, Las Vegas",
      target: "Mandarin Oriental, Las Vegas",
      date: "18 Sep 2025",
      amount: "CHF 367.29",
      baseAmount: "CHF 367.29",
      status: "settled",
    },
  ],
};
