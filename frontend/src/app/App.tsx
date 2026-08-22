import { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Shield,
  TrendingUp,
  X,
} from "lucide-react";

import { loadAnalysis, runScenario } from "../api/radar";
import type {
  DashboardResponse,
  DecisionCard,
  ForecastEvent,
  ScenarioResponse,
} from "../api/types";

function chf(value: number): string {
  const sign = value < 0 ? "-" : "";
  const amount = Math.round(Math.abs(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "’");

  return `${sign}CHF\u00a0${amount}`;
}

function fullDate(value: string | null): string {
  if (!value) return "Kein Engpass";

  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
}

function shortDate(value: string): string {
  const [, month, day] = value.split("-");
  return `${day}.${month}`;
}

function decisionIcon(eventType: DecisionCard["event_type"]) {
  if (eventType === "expense_increase") {
    return <TrendingUp size={16} />;
  }

  if (eventType === "liquidity_risk") {
    return <Shield size={16} />;
  }

  return <AlertTriangle size={16} />;
}

type ChartRow = {
  date: string;
  p10: number;
  p50: number;
  p90: number;
  range: [number, number];
  p50Base?: number;
};

function ChartTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;

  const row = payload[0]?.payload as ChartRow | undefined;
  if (!row) return null;

  return (
    <div className="min-w-[190px] rounded-xl border border-black/[0.07] bg-white p-3 text-xs shadow-xl">
      <p className="mb-2 font-semibold text-[#1C1C1E]">
        {fullDate(row.date)}
      </p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-[#9CA3AF]">Erwartet</span>
          <span className="font-mono font-medium text-[#1C1C1E]">
            {chf(row.p50)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[#9CA3AF]">P10 – P90</span>
          <span className="font-mono text-[#9CA3AF]">
            {chf(row.p10)} – {chf(row.p90)}
          </span>
        </div>
      </div>
    </div>
  );
}

function DetailModal({
  card,
  onClose,
}: {
  card: DecisionCard;
  onClose: () => void;
}) {
  const highPriority = card.priority === "high";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
      <button
        aria-label="Details schliessen"
        className="absolute inset-0 bg-black/25 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between rounded-t-2xl border-b border-black/[0.06] bg-white px-6 py-4">
          <div>
            <div className="mb-1 flex items-center gap-1.5">
              <AlertTriangle
                size={12}
                className={highPriority ? "text-red-500" : "text-amber-500"}
              />
              <span
                className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  highPriority ? "text-red-500" : "text-amber-600"
                }`}
              >
                Entscheidungshinweis
              </span>
            </div>
            <h2 className="max-w-[360px] text-sm font-semibold leading-snug text-[#1C1C1E]">
              {card.title}
            </h2>
          </div>

          <button
            aria-label="Schliessen"
            onClick={onClose}
            className="ml-4 mt-0.5 shrink-0 rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-black/5 hover:text-[#1C1C1E]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F7F7F7] p-3.5">
              <p className="mb-0.5 text-[11px] text-[#9CA3AF]">Status</p>
              <p className="text-sm font-semibold text-[#1C1C1E]">
                {card.status}
              </p>
            </div>

            <div className="rounded-xl bg-[#F7F7F7] p-3.5">
              <p className="mb-1.5 text-[11px] text-[#9CA3AF]">Konfidenz</p>
              <div className="flex items-center gap-2">
                <p className="font-mono text-[17px] font-semibold text-[#1C1C1E]">
                  {card.confidence}%
                </p>
                <div className="h-1 flex-1 rounded-full bg-[#E5E5E5]">
                  <div
                    className="h-1 rounded-full bg-[#F5C518]"
                    style={{ width: `${card.confidence}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Risiko
            </h3>
            <p className="text-sm leading-relaxed text-[#374151]">{card.risk}</p>
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Ursache
            </h3>
            <p className="text-sm leading-relaxed text-[#374151]">{card.cause}</p>
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Auswirkung
            </h3>
            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm leading-relaxed text-red-800">{card.impact}</p>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Confidence
            </h3>
            <p className="text-sm leading-relaxed text-[#374151]">
              {card.confidence_reason}
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Stützende Transaktionen
            </h3>
            <p className="mb-2 text-xs text-[#9CA3AF]">
              {card.evidence_summary}
            </p>

            {card.evidence.length > 0 ? (
              <div className="space-y-1.5">
                {card.evidence.map((transaction, index) => (
                  <div
                    key={`${transaction.date}-${transaction.account_id}-${index}`}
                    className="flex items-center justify-between gap-4 rounded-xl bg-[#F7F7F7] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#9CA3AF]">
                        {fullDate(transaction.date)} · {transaction.account_id}
                      </p>
                      <p className="truncate text-[13px] text-[#1C1C1E]">
                        {transaction.counterparty} · {transaction.transaction_name}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-[13px] font-medium text-[#1C1C1E]">
                      {chf(transaction.amount)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-[#F7F7F7] p-3 text-sm text-[#6B7280]">
                Keine einzelnen Belegtransaktionen verfügbar.
              </p>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
              Mögliche Optionen
            </h3>
            <div className="space-y-2">
              {card.options.map((option) => (
                <div
                  key={option}
                  className="flex items-center gap-2.5 rounded-xl bg-[#F0F0F0] px-4 py-2.5 text-sm font-medium text-[#1C1C1E]"
                >
                  <ArrowRight size={14} />
                  {option}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

const WHAT_IF_OPTIONS = [
  { label: "Kein Eingang", days: null as number | null },
  { label: "In 7 Tagen", days: 7 },
  { label: "In 14 Tagen", days: 14 },
  { label: "In 21 Tagen", days: 21 },
];

export default function App2_0() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [scenario, setScenario] = useState<ScenarioResponse | null>(null);
  const [selectedCard, setSelectedCard] = useState<DecisionCard | null>(null);
  const [selectedDelay, setSelectedDelay] = useState<number | null>(null);
  const [balanceInput, setBalanceInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshDashboard(currentBalance?: number) {
    try {
      setLoading(true);
      setError(null);
      const result = await loadAnalysis({
      horizon_days: 90,
      account_scope: "all",
      ...(currentBalance !== undefined
        ? { current_balance: currentBalance }
        : {}),
    });
      setDashboard(result);
      setScenario(null);
      setSelectedDelay(null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Backend konnte nicht geladen werden.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshDashboard();
  }, []);

  const incomeEvent = useMemo<ForecastEvent | null>(() => {
    if (!dashboard) return null;

    return (
      [...dashboard.forecast_events]
        .filter((event) => event.direction === "income" && event.amount > 0)
        .sort((left, right) => right.amount - left.amount)[0] ?? null
    );
  }, [dashboard]);

  const visibleForecast = useMemo(() => {
    if (scenario) return scenario.scenario_forecast;
    return dashboard?.forecast ?? [];
  }, [dashboard, scenario]);

  const chartData = useMemo<ChartRow[]>(() => {
    return visibleForecast.map((point, index) => ({
      date: point.date,
      p10: point.p10,
      p50: point.p50,
      p90: point.p90,
      range: [point.p10, point.p90],
      p50Base: scenario ? dashboard?.forecast[index]?.p50 : undefined,
    }));
  }, [dashboard, scenario, visibleForecast]);

  const shortfallDate = useMemo(() => {
    if (!dashboard) return null;

    return (
      visibleForecast.find(
        (point) => point.p10 < dashboard.liquidity_buffer,
      )?.date ?? null
    );
  }, [dashboard, visibleForecast]);

    const bufferAlreadyBelow =
    dashboard !== null &&
    dashboard.available_balance < dashboard.liquidity_buffer;

  async function selectScenario(days: number | null) {
    setSelectedDelay(days);
    setError(null);

    if (days === null) {
      setScenario(null);
      return;
    }

    if (!dashboard || !incomeEvent) {
      setError("Kein regelmässiger Zahlungseingang für das Szenario erkannt.");
      return;
    }

    try {
      setScenarioLoading(true);
      const result = await runScenario({
        as_of_date: dashboard.as_of_date,
        horizon_days: 90,
        account_scope: dashboard.account_scope,
        current_balance: dashboard.available_balance,
        liquidity_buffer: dashboard.liquidity_buffer,
        income_counterparty: incomeEvent.counterparty,
        payment_delay_days: days,
        payment_amount: incomeEvent.amount,
      });
      setScenario(result);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Szenario konnte nicht berechnet werden.",
      );
    } finally {
      setScenarioLoading(false);
    }
  }

  function applyBalance() {
    const normalized = balanceInput.replace(/[’'\s]/g, "").replace(",", ".");
    const balance = Number(normalized);

    if (!Number.isFinite(balance)) {
      setError("Bitte ein gültiges Guthaben eingeben.");
      return;
    }

    void refreshDashboard(balance);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2F2F4]">
        <div className="flex items-center gap-3 text-sm text-[#6B7280]">
          <RefreshCw size={18} className="animate-spin" />
          Finanzdaten werden analysiert …
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2F2F4] p-6">
        <div className="max-w-lg rounded-2xl border border-red-100 bg-white p-6">
          <h1 className="font-semibold text-red-700">Backend nicht erreichbar</h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            {error ?? "Die Analyse konnte nicht geladen werden."}
          </p>
          <button
            onClick={() => void refreshDashboard()}
            className="mt-4 rounded-xl bg-[#1C1C1E] px-4 py-2 text-sm font-medium text-white"
          >
            Erneut versuchen
          </button>
        </div>
      </div>
    );
  }

  const scenarioProtected = scenario?.buffer_protected ?? false;
  const scenarioMessage = scenario
    ? scenario.summary
    : shortfallDate
      ? `Im Basisszenario wird der Liquiditätspuffer am ${fullDate(shortfallDate)} unterschritten.`
      : "Im Basisszenario wird der Liquiditätspuffer nicht unterschritten.";

  return (
    <div className="min-h-screen bg-[#F2F2F4]">
      <nav className="border-b border-white/[0.04] bg-[#1C1C1E]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F5C518] text-[11px] font-bold text-[#1C1C1E]">
              R
            </div>
            <span className="text-sm font-medium tracking-wide text-white">
              Financial Decision Radar
            </span>
          </div>
          <span className="font-mono text-[11px] text-white/40">
            {fullDate(dashboard.as_of_date)}
          </span>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-4 px-5 py-6 sm:px-8">
        {error && (
          <div className="flex items-start justify-between gap-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Fehler schliessen">
              <X size={15} />
            </button>
          </div>
        )}

        <section className="rounded-2xl border border-black/[0.05] bg-white px-6 py-5">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div>
              <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
                Unternehmen
              </p>
              <h1 className="text-[20px] font-semibold text-[#1C1C1E]">
                {dashboard.company}
              </h1>
            </div>

            <div className="flex flex-wrap gap-x-8 gap-y-3">
              {[
                {
                  label: "Netto-Cashflow",
                  value: chf(dashboard.net_cashflow),
                  alert: false,
                },
                {
                  label: "Liquiditätspuffer",
                  value: chf(dashboard.liquidity_buffer),
                  alert: false,
                },
                {
                  label: bufferAlreadyBelow
                    ? "Pufferstatus"
                    : "Möglicher Engpass",
                  value: bufferAlreadyBelow
                    ? dashboard.balance_source === "user_input"
                      ? "Bereits unterschritten"
                      : "Laut Schätzung unterschritten"
                    : fullDate(shortfallDate),
                  alert: bufferAlreadyBelow || shortfallDate !== null,
                },
              ].map((metric) => (
                <div key={metric.label}>
                  <p className="mb-0.5 text-[11px] text-[#9CA3AF]">
                    {metric.label}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {metric.alert && (
                      <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-red-500" />
                    )}
                    <p
                      className={`font-mono text-base font-semibold tracking-tight ${
                        metric.alert ? "text-red-600" : "text-[#1C1C1E]"
                      }`}
                    >
                      {metric.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-black/[0.05] pt-4 sm:flex-row sm:items-end">
            <label className="flex-1">
              <span className="mb-1 block text-[11px] text-[#6B7280]">
                Aktuelles Guthaben für die Prognose
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={balanceInput}
                onChange={(event) => setBalanceInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && applyBalance()}
                placeholder={chf(dashboard.available_balance)}
                className="w-full rounded-xl border border-black/[0.10] px-3 py-2 text-sm outline-none focus:border-[#F5C518]"
              />
            </label>
            <button
              onClick={applyBalance}
              className="rounded-xl bg-[#1C1C1E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2D2D2D]"
            >
              Guthaben übernehmen
            </button>
            <p className="pb-2 text-[11px] text-[#9CA3AF]">
              Aktuell: {chf(dashboard.available_balance)}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-black/[0.05] bg-white px-6 pb-3 pt-5">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <h2 className="text-base font-semibold text-[#1C1C1E]">
                {dashboard.horizon_days}-Tage Liquiditätsprognose
              </h2>
              <p className="mt-0.5 text-[12px] text-[#9CA3AF]">
                {scenario
                  ? `Szenario: ${incomeEvent?.counterparty ?? "Zahlungseingang"} in ${selectedDelay} Tagen`
                  : "Basisszenario aus wiederkehrenden Transaktionen"}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-4 text-[11px] text-[#9CA3AF]">
              <span className="flex items-center gap-1.5">
                <span className="h-[2px] w-5 bg-[#1C1C1E]" /> P50
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-5 rounded-sm bg-[#F5C518]/30" /> P10–P90
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-[2px] w-5 border-t-2 border-dashed border-[#F5C518]" /> Puffer
              </span>
              {scenario && (
                <span className="flex items-center gap-1.5">
                  <span className="h-[2px] w-5 border-t-2 border-dashed border-[#D1D5DB]" /> Basis
                </span>
              )}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={270}>
            <ComposedChart
              data={chartData}
              margin={{ top: 6, right: 8, bottom: 0, left: 4 }}
            >
              <defs>
                <linearGradient id="bandFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F5C518" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#F5C518" stopOpacity={0.06} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="rgba(0,0,0,0.04)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                tick={{ fontSize: 10, fill: "#9CA3AF", fontFamily: "monospace" }}
                axisLine={false}
                tickLine={false}
                minTickGap={45}
              />
              <YAxis
                tickFormatter={(value) => `${Math.round(value / 1000)}k`}
                tick={{ fontSize: 10, fill: "#9CA3AF", fontFamily: "monospace" }}
                axisLine={false}
                tickLine={false}
                width={42}
                domain={["auto", "auto"]}
              />
              <Tooltip content={<ChartTooltip />} />

              <ReferenceLine
                y={dashboard.liquidity_buffer}
                ifOverflow="extendDomain"
                stroke="#F5C518"
                strokeDasharray="5 3"
                strokeWidth={1.5}
                label={{
                  value: "Puffer",
                  position: "insideTopRight",
                  fill: "#A07E0C",
                  fontSize: 9,
                }}
              />

              {shortfallDate && !bufferAlreadyBelow && (
                <ReferenceLine
                  x={shortfallDate}
                  stroke="#DC2626"
                  strokeDasharray="4 3"
                  label={{
                    value: "Engpass",
                    position: "insideTopRight",
                    fill: "#DC2626",
                    fontSize: 9,
                  }}
                />
              )}

              <Area
                type="monotone"
                dataKey="range"
                fill="url(#bandFill)"
                stroke="none"
                isAnimationActive={false}
              />

              {scenario && (
                <Line
                  type="monotone"
                  dataKey="p50Base"
                  stroke="#D1D5DB"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  dot={false}
                  isAnimationActive={false}
                />
              )}

              <Line
                type="monotone"
                dataKey="p50"
                stroke="#1C1C1E"
                strokeWidth={2}
                dot={(properties: any) => {
                  const { cx, cy, payload, index } = properties;
                  if (payload.date !== shortfallDate) {
                    return <g key={`dot-${index}`} />;
                  }

                  return (
                    <g key={`dot-${index}`}>
                      <circle cx={cx} cy={cy} r={7} fill="white" stroke="#DC2626" strokeWidth={2} />
                      <circle cx={cx} cy={cy} r={3} fill="#DC2626" />
                    </g>
                  );
                }}
                activeDot={{ r: 4, fill: "#1C1C1E", stroke: "white", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-[#1C1C1E]">Entscheidungsradar</h2>
            <span className="text-[11px] text-[#9CA3AF]">
              {dashboard.decisions.length} Hinweise · nach Dringlichkeit
            </span>
          </div>

          {dashboard.decisions.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {dashboard.decisions.map((card) => {
                const red = card.priority === "high";

                return (
                  <button
                    key={card.id}
                    onClick={() => setSelectedCard(card)}
                    className={`group rounded-2xl border bg-white p-5 text-left transition-all hover:shadow-lg hover:shadow-black/[0.06] ${
                      red ? "border-red-100" : "border-amber-100"
                    }`}
                  >
                    <div className="mb-4 flex items-start justify-between">
                      <div
                        className={`rounded-xl p-2 ${
                          red
                            ? "bg-red-50 text-red-500"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {decisionIcon(card.event_type)}
                      </div>
                      <ChevronRight
                        size={15}
                        className="mt-1 text-[#D1D5DB] transition-colors group-hover:text-[#6B7280]"
                      />
                    </div>

                    <p className="mb-3 text-[13px] font-semibold leading-snug text-[#1C1C1E]">
                      {card.title}
                    </p>
                    <p className="line-clamp-3 min-h-[54px] text-[12px] leading-relaxed text-[#6B7280]">
                      {card.risk}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          red
                            ? "bg-red-50 text-red-600"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {card.confidence}% Konfidenz
                      </span>
                      <span className="text-[11px] text-[#C4C4C4] group-hover:text-[#9CA3AF]">
                        Details →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-green-100 bg-white p-5 text-sm text-green-800">
              Keine priorisierten Hinweise für den aktuellen Zeitraum.
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-black/[0.05] bg-white px-6 py-5">
          <div className="mb-0.5 flex items-center gap-2.5">
            <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[#F5C518] text-[10px] font-bold text-[#1C1C1E]">
              ?
            </div>
            <h2 className="font-semibold text-[#1C1C1E]">Was wäre, wenn?</h2>
          </div>

          <p className="mb-5 ml-[28px] text-[13px] text-[#9CA3AF]">
            {incomeEvent
              ? `Wann kommt der erwartete Zahlungseingang von ${incomeEvent.counterparty}?`
              : "Kein regelmässiger Zahlungseingang für ein Szenario erkannt."}
          </p>

          <div className="mb-4 flex flex-wrap gap-2">
            {WHAT_IF_OPTIONS.map((option) => {
              const active = selectedDelay === option.days;

              return (
                <button
                  key={option.label}
                  disabled={!incomeEvent || scenarioLoading}
                  onClick={() => void selectScenario(option.days)}
                  className={`rounded-xl border px-4 py-2 text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? "border-[#1C1C1E] bg-[#1C1C1E] text-white"
                      : "border-black/[0.10] bg-white text-[#1C1C1E] hover:border-black/[0.18] hover:bg-[#F7F7F7]"
                  }`}
                >
                  {option.label}
                  {active && scenario?.buffer_protected && (
                    <span className="ml-1.5 text-[10px] font-semibold text-green-300">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className={`flex items-start gap-3 rounded-xl border p-4 transition-all ${
              scenarioProtected
                ? "border-green-100 bg-green-50"
                : shortfallDate
                  ? "border-red-100 bg-red-50"
                  : "border-[#F5C518]/40 bg-[#FFFBEB]"
            }`}
          >
            {scenarioLoading ? (
              <RefreshCw size={17} className="mt-0.5 shrink-0 animate-spin text-[#6B7280]" />
            ) : scenarioProtected ? (
              <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-green-500" />
            ) : (
              <AlertTriangle
                size={17}
                className={`mt-0.5 shrink-0 ${shortfallDate ? "text-red-500" : "text-amber-500"}`}
              />
            )}

            <p
              className={`text-sm leading-relaxed ${
                scenarioProtected
                  ? "text-green-800"
                  : shortfallDate
                    ? "text-red-800"
                    : "text-amber-900"
              }`}
            >
              {scenarioLoading ? "Szenario wird berechnet …" : scenarioMessage}
            </p>
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] text-[#C4C4C4]">
          Financial Decision Radar · Liquiditätsanalyse für Schweizer KMU · MVP
        </p>
      </main>

      {selectedCard && (
        <DetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}
    </div>
  );
}