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
  direction: "income" | "expense";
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
  event_type:
    | "missing_income"
    | "expense_increase"
    | "liquidity_risk";
  priority: "high" | "medium" | "low";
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

export interface DashboardResponse {
  company: string;
  as_of_date: string;
  net_cashflow: number;
  available_balance: number;
  balance_source: "default_zero" | "user_input";
  liquidity_buffer: number;
  earliest_shortfall: string | null;
  minimum_p10_balance: number;
  net_cashflow_method: string;
  buffer_method: string;
  horizon_days: number;
  forecast: ForecastPoint[];
  forecast_events: ForecastEvent[];
  decisions: DecisionCard[];
}

export interface ScenarioRequest {
  as_of_date: string;
  horizon_days: 30 | 60 | 90;
  current_balance: number;
  liquidity_buffer: number;
  income_counterparty: string;
  payment_delay_days: number;
  payment_amount: number;
  postpone_counterparty?: string;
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
}
