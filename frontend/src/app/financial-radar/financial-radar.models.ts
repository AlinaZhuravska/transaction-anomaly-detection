export type AccountScope = 'private' | 'business' | 'all';
export type HorizonDays = 30 | 60 | 90;
export type TransactionDirection = 'income' | 'expense';
export type DecisionPriority = 'high' | 'medium' | 'low';

export interface ForecastPoint {
  readonly date: string;
  readonly p10: number;
  readonly p50: number;
  readonly p90: number;
}

export interface ForecastEvent {
  readonly date: string;
  readonly label: string;
  readonly counterparty: string;
  readonly amount: number;
  readonly direction: TransactionDirection;
  readonly confidence: number;
}

export interface EvidenceTransaction {
  readonly date: string;
  readonly account_id: string;
  readonly counterparty: string;
  readonly amount: number;
  readonly transaction_name: string;
}

export interface DecisionCard {
  readonly id: string;
  readonly rank: number;
  readonly event_type: string;
  readonly priority: DecisionPriority;
  readonly status: string;
  readonly title: string;
  readonly risk: string;
  readonly impact: string;
  readonly cause: string;
  readonly confidence: number;
  readonly confidence_reason: string;
  readonly evidence_summary: string;
  readonly evidence: readonly EvidenceTransaction[];
  readonly options: readonly string[];
}

export interface DataSourceInfo {
  readonly files: readonly string[];
  readonly rows: number;
  readonly accounts: readonly string[];
  readonly date_from: string;
  readonly date_to: string;
}

export interface DashboardResponse {
  readonly company: string;
  readonly account_scope: AccountScope;
  readonly as_of_date: string;
  readonly net_cashflow: number;
  readonly available_balance: number;
  readonly balance_source: 'estimated_from_net_cashflow' | 'user_input';
  readonly liquidity_buffer: number;
  readonly earliest_shortfall: string | null;
  readonly minimum_p10_balance: number;
  readonly net_cashflow_method: string;
  readonly buffer_method: string;
  readonly horizon_days: HorizonDays;
  readonly forecast_model?: string;
  readonly source: DataSourceInfo;
  readonly forecast: readonly ForecastPoint[];
  readonly forecast_events: readonly ForecastEvent[];
  readonly decisions: readonly DecisionCard[];
}

export interface ScenarioRequest {
  readonly as_of_date?: string | null;
  readonly horizon_days?: HorizonDays;
  readonly current_balance?: number | null;
  readonly liquidity_buffer?: number | null;
  readonly account_scope?: AccountScope;
  readonly income_counterparty: string;
  readonly payment_delay_days: number;
  readonly payment_amount: number;
}

export interface ScenarioResponse {
  readonly original_forecast: readonly ForecastPoint[];
  readonly scenario_forecast: readonly ForecastPoint[];
  readonly scenario_events: readonly ForecastEvent[];
  readonly original_minimum_balance: number;
  readonly scenario_minimum_balance: number;
  readonly liquidity_buffer: number;
  readonly buffer_protected: boolean;
  readonly summary: string;
  readonly decision_status: string;
  readonly account_scope?: AccountScope;
  readonly forecast_model?: string;
}

export interface RadarChart {
  readonly range: string;
  readonly median: string;
  readonly baseline: string;
  readonly bufferY: number;
  readonly firstDate: string;
  readonly middleDate: string;
  readonly lastDate: string;
  readonly maximum: number;
  readonly minimum: number;
}
