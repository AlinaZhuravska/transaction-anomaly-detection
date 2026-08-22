export type ViewId = "overview" | "accounts" | "transactions" | "anomaly";

export type ReviewStatus = "reference" | "anomaly" | "settled";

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
  users: CompanyUser[];
  transactions: TransactionRecord[];
}

export const anomalyReview: AnomalyReview = {
  dataset: {
    fileName: "jeanine_2025_Account3_2025.csv",
    account: "Account3 / KK-Konto",
    ownerLabel: "Jeanine",
    period: "2025",
    rows: 261,
    columns: 15,
  },
  alert: {
    transactionId: "tx-2025-05-02-airbnb",
    title: "Apartment in Vesterboro, AirBnB",
    merchant: "AirBnB",
    date: "02 May 2025",
    amount: "EUR 535.15",
    baseAmount: "CHF 535.15",
    exchangeRate: 1,
    consensus: 0.971903,
    rank: 1,
    population: 261,
    agreement: 3,
  },
  scores: {
    isolationForest: 0.996169,
    localOutlierFactor: 0.91954,
    pcaReconstruction: 1,
  },
  users: [
    {
      id: "jeanine",
      initials: "JE",
      name: "Jeanine",
      role: "Finance administrator",
      access: "Payments & account review",
      account: "Account3 · KK-Konto",
      activity: "AirBnB · 02 May 2025",
      amount: "EUR 535.15",
      detail: "Anomaly rank #1",
      status: "anomaly",
    },
    {
      id: "alex",
      initials: "AM",
      name: "Alex Morgan",
      role: "Operations manager",
      access: "Transfers & approvals",
      account: "Account1 · Privatkonto",
      activity: "Kreditkarten-Zahlung · 23 Dec 2025",
      amount: "CHF 287.95",
      detail: "Reference activity",
      status: "reference",
    },
    {
      id: "samira",
      initials: "SK",
      name: "Samira Keller",
      role: "Accountant",
      access: "Expenses & reporting",
      account: "Expense card pool",
      activity: "No model-ranked activity",
      amount: "Normal",
      detail: "Company directory context",
      status: "reference",
    },
    {
      id: "luca",
      initials: "LF",
      name: "Luca Frei",
      role: "Company viewer",
      access: "Read-only",
      account: "No payment account",
      activity: "No transaction activity",
      amount: "Normal",
      detail: "Company directory context",
      status: "reference",
    },
  ],
  transactions: [
    {
      id: "tx-2025-05-02-airbnb",
      title: "Apartment in Vesterboro, AirBnB",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "AirBnB",
      date: "02 May 2025",
      amount: "EUR 535.15",
      baseAmount: "CHF 535.15",
      status: "anomaly",
    },
    {
      id: "tx-2025-05-02-amazon",
      title: "Bestellung Amazon 2",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Amazon",
      date: "02 May 2025",
      amount: "EUR 122.39",
      baseAmount: "CHF 122.39",
      status: "settled",
    },
    {
      id: "tx-2025-04-28-luce",
      title: "Ristorante Luce",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Ristorante Luce",
      date: "28 Apr 2025",
      amount: "CHF 63.90",
      baseAmount: "CHF 63.90",
      status: "settled",
    },
    {
      id: "tx-2025-04-26-paypal",
      title: "Paypal",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Paypal",
      date: "26 Apr 2025",
      amount: "CHF 249.80",
      baseAmount: "CHF 249.80",
      status: "settled",
    },
    {
      id: "tx-2025-04-25-amazon",
      title: "Bestellung Amazon 2",
      type: "expense",
      source: "Account3 · KK-Konto",
      target: "Amazon",
      date: "25 Apr 2025",
      amount: "EUR 69.90",
      baseAmount: "CHF 69.90",
      status: "settled",
    },
  ],
};
