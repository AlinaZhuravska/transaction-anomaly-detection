export type AccountScope = "private" | "business" | "all";

export type HorizonDays = 30 | 60 | 90;

export type TransactionDirection = "income" | "expense";

export type DecisionEventType =
  | "missing_income"
  | "expense_increase"
  | "liquidity_risk"
  | "duplicate_charge"
  | "amount_anomaly";

export type DecisionPriority = "high" | "medium" | "low";


export interface ForecastPoint {
  date: string;
  p10: number;
  p50: number;
  p90: number;
}


export interface ForecastEvent {
  date: string;
  label: string;
  counterparty: string;
  amount: number;
  direction: TransactionDirection;
  confidence: number;
}


export interface EvidenceTransaction {
  date: string;
  account_id: string;
  counterparty: string;
  amount: number;
  transaction_name: string;
}


export interface DecisionCard {
  id: string;
  rank: number;
  event_type: DecisionEventType;
  priority: DecisionPriority;

  status: string;
  title: string;
  risk: string;
  impact: string;
  cause: string;

  confidence: number;
  confidence_reason: string;

  evidence_summary: string;
  evidence: EvidenceTransaction[];
  options: string[];
}


export interface DataSourceInfo {
  files: string[];
  rows: number;
  accounts: string[];
  date_from: string;
  date_to: string;
}


export interface AnalysisRequest {
  as_of_date?: string | null;
  horizon_days?: HorizonDays;

  current_balance?: number | null;
  liquidity_buffer?: number | null;

  account_scope?: AccountScope;
}


export interface DashboardResponse {
  company: string;
  account_scope: AccountScope;
  as_of_date: string;

  net_cashflow: number;
  available_balance: number;
  balance_source:
  | "estimated_from_net_cashflow"
  | "user_input";

  liquidity_buffer: number;
  earliest_shortfall: string | null;
  minimum_p10_balance: number;

  net_cashflow_method: string;
  buffer_method: string;

  horizon_days: HorizonDays;

  /*
   * Optional, damit das Frontend auch mit einer Backend-Version
   * ohne dieses Metadatenfeld funktioniert.
   */
  forecast_model?: string;

  source: DataSourceInfo;

  forecast: ForecastPoint[];
  forecast_events: ForecastEvent[];
  decisions: DecisionCard[];
}


export interface ScenarioRequest {
  as_of_date?: string | null;
  horizon_days?: HorizonDays;

  current_balance?: number | null;
  liquidity_buffer?: number | null;

  account_scope?: AccountScope;

  income_counterparty: string;
  payment_delay_days: number;
  payment_amount: number;

  postpone_counterparty?: string | null;
  postpone_days?: number;
}


export interface ScenarioResponse {
  original_forecast: ForecastPoint[];
  scenario_forecast: ForecastPoint[];
  scenario_events: ForecastEvent[];

  original_minimum_balance: number;
  scenario_minimum_balance: number;

  liquidity_buffer: number;
  buffer_protected: boolean;

  summary: string;
  decision_status: string;

  account_scope?: AccountScope;
  forecast_model?: string;
}