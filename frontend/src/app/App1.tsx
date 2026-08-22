import { useState, useMemo } from "react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import {
  X,
  AlertTriangle,
  TrendingUp,
  Shield,
  ChevronRight,
  CheckCircle2,
  Clock,
  ArrowRight,
  FileText,
} from "lucide-react";

// ── Utilities ─────────────────────────────────────────────────────

function chf(n: number) {
  return (
    "CHF " +
    Math.round(n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, "’")
  );
}

function dateLabel(offsetDays: number) {
  const d = new Date(2026, 7, 21);
  d.setDate(d.getDate() + offsetDays);
  return (
    String(d.getDate()).padStart(2, "0") +
    "." +
    String(d.getMonth() + 1).padStart(2, "0")
  );
}

// ── Forecast data ─────────────────────────────────────────────────

const RAW = [
  { day: 0,  p50: 46800, p10: 43000, p90: 50600 },
  { day: 7,  p50: 37200, p10: 29800, p90: 47400 },
  { day: 13, p50: 22600, p10:  6400, p90: 35800 }, // Sep 3 — Engpass
  { day: 21, p50: 31400, p10: 11200, p90: 46800 },
  { day: 28, p50: 34600, p10: 14800, p90: 50200 },
  { day: 35, p50: 37800, p10: 18200, p90: 54400 },
  { day: 42, p50: 29400, p10: 10800, p90: 47000 },
  { day: 49, p50: 34200, p10: 15600, p90: 51800 },
  { day: 56, p50: 39600, p10: 20200, p90: 57200 },
  { day: 63, p50: 36800, p10: 17600, p90: 54400 },
  { day: 70, p50: 29600, p10: 11200, p90: 49200 },
  { day: 77, p50: 35200, p10: 16800, p90: 54600 },
  { day: 84, p50: 41400, p10: 21600, p90: 60200 },
  { day: 90, p50: 44800, p10: 24200, p90: 63400 },
];

function buildForecast(bergmannDay: number | null) {
  return RAW.map((pt) => {
    const adj =
      bergmannDay !== null && pt.day >= bergmannDay ? 28400 : 0;
    return {
      day: pt.day,
      label: dateLabel(pt.day),
      p50: pt.p50 + adj,
      lower: pt.p10 + adj,
      band: pt.p90 - pt.p10,
      buffer: 15000,
    };
  });
}

// ── Chart Tooltip ─────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const get = (key: string) =>
    payload.find((p: any) => p.dataKey === key)?.value ?? 0;
  const p50 = get("p50");
  const lower = get("lower");
  const band = get("band");
  return (
    <div
      className="bg-white border border-black/[0.07] rounded-xl p-3 shadow-xl text-xs"
      style={{ minWidth: 168 }}
    >
      <p className="font-semibold text-[#1C1C1E] mb-2 font-display">{label}</p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-[#9CA3AF]">Erwartet</span>
          <span className="font-mono font-medium text-[#1C1C1E]">
            {chf(p50)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[#9CA3AF]">Min – Max</span>
          <span className="font-mono text-[#9CA3AF]">
            {chf(lower)} – {chf(lower + band)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Detail Modal ──────────────────────────────────────────────────

function DetailModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full overflow-y-auto"
        style={{ maxWidth: 440, maxHeight: "90vh" }}
      >
        {/* Modal header */}
        <div className="sticky top-0 bg-white border-b border-black/[0.06] px-6 py-4 flex items-start justify-between rounded-t-2xl z-10">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle size={12} className="text-red-500" />
              <span className="text-[10px] font-semibold text-red-500 uppercase tracking-[0.1em]">
                Entscheidungshinweis
              </span>
            </div>
            <h2
              className="text-sm font-semibold text-[#1C1C1E] leading-snug"
              style={{ maxWidth: 280 }}
            >
              Zahlungseingang von Bergmann AG fehlt
            </h2>
          </div>
          <button
            onClick={onClose}
            className="ml-4 mt-0.5 p-1.5 rounded-lg hover:bg-black/5 text-[#9CA3AF] hover:text-[#1C1C1E] transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Key metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#F7F7F7] rounded-xl p-3.5">
              <p className="text-[11px] text-[#9CA3AF] mb-0.5">Ausstehend</p>
              <p className="font-mono font-semibold text-[#1C1C1E] text-[17px]">
                CHF 28&#8217;400
              </p>
            </div>
            <div className="bg-[#F7F7F7] rounded-xl p-3.5">
              <p className="text-[11px] text-[#9CA3AF] mb-1.5">Konfidenz</p>
              <div className="flex items-center gap-2">
                <p className="font-mono font-semibold text-[#1C1C1E] text-[17px]">
                  91%
                </p>
                <div className="flex-1 bg-[#E5E5E5] rounded-full h-1">
                  <div
                    className="h-1 rounded-full"
                    style={{ width: "91%", backgroundColor: "#F5C518" }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Ursache */}
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF] mb-2">
              Ursache
            </h3>
            <p className="text-sm text-[#374151] leading-relaxed">
              Rechnung Nr.&nbsp;2026-0412 für{" "}
              <em>Projekt Nordlicht, Phase&nbsp;2</em> war am{" "}
              <strong className="text-[#1C1C1E]">14.08.2026</strong> fällig
              und ist nicht eingegangen. Bergmann AG weist eine durchschnittliche
              Verzugszeit von 3&nbsp;Tagen auf.
            </p>
          </section>

          {/* Auswirkung */}
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF] mb-2">
              Auswirkung
            </h3>
            <div className="bg-red-50 border border-red-100 rounded-xl p-4">
              <p className="text-sm text-red-800 leading-relaxed">
                Liquidität fällt unter den Puffer von{" "}
                <strong>CHF&nbsp;15&#8217;000</strong> am{" "}
                <strong>03.09.2026</strong>. Prognostiziertes Minimum:{" "}
                <strong>CHF&nbsp;6&#8217;400</strong>.
              </p>
            </div>
          </section>

          {/* Transaktionen */}
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF] mb-2">
              Stützende Transaktionen
            </h3>
            <div className="space-y-1.5">
              {[
                {
                  date: "12.06.2025",
                  desc: "Bergmann AG · Projekt Alpensicht",
                  amount: "+CHF 32’000",
                  status: "Pünktlich",
                  statusColor: "text-green-600",
                },
                {
                  date: "08.02.2026",
                  desc: "Bergmann AG · Projekt Westflügel",
                  amount: "+CHF 28’000",
                  status: "5 Tage Verzug",
                  statusColor: "text-amber-600",
                },
                {
                  date: "14.08.2026",
                  desc: "Bergmann AG · Projekt Nordlicht",
                  amount: "+CHF 28’400",
                  status: "Ausstehend",
                  statusColor: "text-[#9CA3AF]",
                },
              ].map((tx, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5 bg-[#F7F7F7] rounded-xl"
                >
                  <div>
                    <p className="font-mono text-[11px] text-[#9CA3AF]">
                      {tx.date}
                    </p>
                    <p className="text-[13px] text-[#1C1C1E]">{tx.desc}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-[13px] font-medium text-[#1C1C1E]">
                      {tx.amount}
                    </p>
                    <p className={`text-[11px] ${tx.statusColor}`}>
                      {tx.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Massnahmen */}
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF] mb-2">
              Mögliche Massnahmen
            </h3>
            <div className="space-y-2">
              {[
                {
                  label: "Zahlungserinnerung senden",
                  Icon: FileText,
                  primary: true,
                },
                {
                  label: "Vorauszahlung vereinbaren",
                  Icon: ArrowRight,
                  primary: false,
                },
                {
                  label: "Kontokorrentlimit prüfen",
                  Icon: Clock,
                  primary: false,
                },
              ].map((a, i) => (
                <button
                  key={i}
                  className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    a.primary
                      ? "bg-[#1C1C1E] text-white hover:bg-[#2D2D2D]"
                      : "bg-[#F0F0F0] text-[#1C1C1E] hover:bg-[#E5E5E5]"
                  }`}
                >
                  <a.Icon size={14} />
                  {a.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────

const WHAT_IF_OPTIONS = [
  { label: "Kein Eingang", days: null as number | null, safe: false },
  { label: "In 7 Tagen", days: 7, safe: true },
  { label: "In 14 Tagen", days: 14, safe: false },
  { label: "In 21 Tagen", days: 21, safe: false },
];

type CardDef = {
  id: number;
  color: "red" | "amber";
  Icon: React.FC<{ size?: number; className?: string }>;
  title: string;
  metric: string;
  sub: string;
  badge: string;
  clickable: boolean;
};

const CARDS: CardDef[] = [
  {
    id: 1,
    color: "red",
    Icon: AlertTriangle,
    title: "Zahlungseingang von Bergmann AG fehlt",
    metric: "CHF 28’400",
    sub: "ausstehend",
    badge: "91% Konfidenz",
    clickable: true,
  },
  {
    id: 2,
    color: "amber",
    Icon: TrendingUp,
    title: "Kosten bei Printwerk AG gestiegen",
    metric: "+18%",
    sub: "gegenüber Vorperiode",
    badge: "Kostensteigerung",
    clickable: false,
  },
  {
    id: 3,
    color: "red",
    Icon: Shield,
    title: "Liquiditätspuffer gefährdet",
    metric: "CHF 6’400",
    sub: "progn. Minimum",
    badge: "03.09.2026",
    clickable: false,
  },
];

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [bergmannDay, setBergmannDay] = useState<number | null>(null);

  const forecast = useMemo(() => buildForecast(bergmannDay), [bergmannDay]);
  const baseForecast = useMemo(() => buildForecast(null), []);

  const chartData = useMemo(
    () => forecast.map((pt, i) => ({ ...pt, p50Base: baseForecast[i].p50 })),
    [forecast, baseForecast]
  );

  const engpassPt = forecast.find((d) => d.day === 13);
  const showEngpass = (engpassPt?.lower ?? 0) < 15000;
  const engpassXLabel = dateLabel(13);

  const message = useMemo(() => {
    if (bergmannDay === null)
      return {
        ok: false,
        amber: true,
        text: `Ohne Zahlungseingang unterschreitet die Liquidität den Puffer auf ${chf(6400)} am 03.09.2026. Massnahmen empfohlen.`,
      };
    if (bergmannDay === 7)
      return {
        ok: true,
        amber: false,
        text: `Bei Zahlung in 7 Tagen bleibt der Puffer geschützt. Minimales Guthaben: ${chf(34800)}.`,
      };
    if (bergmannDay === 14)
      return {
        ok: false,
        amber: false,
        text: "Bei Zahlung in 14 Tagen wird der Puffer am 03.09.2026 noch unterschritten. Der Eingang kommt einen Tag zu spät.",
      };
    return {
      ok: false,
      amber: false,
      text: "Bei Zahlung in 21 Tagen besteht ein Liquiditätsrisiko von 18 Tagen ohne ausreichenden Puffer.",
    };
  }, [bergmannDay]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F2F2F4" }}>
      {/* Nav */}
      <nav
        className="border-b border-white/[0.04]"
        style={{ backgroundColor: "#1C1C1E" }}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0"
              style={{ backgroundColor: "#F5C518", color: "#1C1C1E" }}
            >
              R
            </div>
            <span className="text-white text-sm font-medium tracking-wide">
              Financial Decision Radar
            </span>
          </div>
          <span className="font-mono text-[11px] text-white/30">
            21.08.2026
          </span>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-6 space-y-4">
        {/* Company header */}
        <div className="bg-white rounded-2xl border border-black/[0.05] px-6 py-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF] mb-0.5">
                Unternehmen
              </p>
              <h1 className="text-[20px] font-semibold text-[#1C1C1E]">
                Alpenblick Design GmbH
              </h1>
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              {[
                { label: "Guthaben", value: "CHF 46’800", alert: false },
                { label: "Liquiditätspuffer", value: "CHF 15’000", alert: false },
                { label: "Möglicher Engpass", value: "03.09.2026", alert: true },
              ].map((m) => (
                <div key={m.label}>
                  <p className="text-[11px] text-[#9CA3AF] mb-0.5">{m.label}</p>
                  <div className="flex items-center gap-1.5">
                    {m.alert && (
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shrink-0" />
                    )}
                    <p
                      className={`font-mono font-semibold text-base tracking-tight ${
                        m.alert ? "text-red-600" : "text-[#1C1C1E]"
                      }`}
                    >
                      {m.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Forecast chart */}
        <div className="bg-white rounded-2xl border border-black/[0.05] px-6 pt-5 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1C1E]">
                90-Tage Liquiditätsprognose
              </h2>
              <p className="text-[12px] text-[#9CA3AF] mt-0.5">
                {bergmannDay !== null
                  ? `Szenario: Bergmann AG zahlt in ${bergmannDay} Tagen`
                  : "Basisszenario: Zahlungseingang von Bergmann AG fehlt"}
              </p>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-4 flex-wrap text-[11px] text-[#9CA3AF] shrink-0">
              <span className="flex items-center gap-1.5">
                <svg width="20" height="2" viewBox="0 0 20 2">
                  <line x1="0" y1="1" x2="20" y2="1" stroke="#1C1C1E" strokeWidth="2" />
                </svg>
                P50
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-3 rounded-sm"
                  style={{ backgroundColor: "#F5C518", opacity: 0.35 }}
                />
                P10–P90
              </span>
              <span className="flex items-center gap-1.5">
                <svg width="20" height="2" viewBox="0 0 20 2">
                  <line x1="0" y1="1" x2="20" y2="1" stroke="#F5C518" strokeWidth="2" strokeDasharray="5 3" />
                </svg>
                Puffer
              </span>
              {bergmannDay !== null && (
                <span className="flex items-center gap-1.5">
                  <svg width="20" height="2" viewBox="0 0 20 2">
                    <line x1="0" y1="1" x2="20" y2="1" stroke="#D1D5DB" strokeWidth="2" strokeDasharray="4 3" />
                  </svg>
                  Basis
                </span>
              )}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={238}>
            <ComposedChart
              data={chartData}
              margin={{ top: 4, right: 4, bottom: 0, left: -4 }}
            >
              <defs>
                <linearGradient id="bandFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F5C518" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#F5C518" stopOpacity={0.06} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="0"
                stroke="rgba(0,0,0,0.04)"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "#9CA3AF", fontFamily: "'DM Mono', monospace" }}
                axisLine={false}
                tickLine={false}
                interval={2}
              />
              <YAxis
                tickFormatter={(v) => `${v / 1000}k`}
                tick={{ fontSize: 10, fill: "#9CA3AF", fontFamily: "'DM Mono', monospace" }}
                axisLine={false}
                tickLine={false}
                width={34}
                domain={[0, 95000]}
                ticks={[0, 15000, 30000, 45000, 60000, 75000, 90000]}
              />

              <Tooltip content={<ChartTooltip />} />

              {/* Horizontal buffer reference */}
              <ReferenceLine
                y={15000}
                stroke="#F5C518"
                strokeDasharray="5 3"
                strokeWidth={1.5}
                label={{
                  value: "Puffer",
                  position: "insideTopRight",
                  fill: "#A07E0C",
                  fontSize: 9,
                  fontFamily: "'DM Mono', monospace",
                  dy: -4,
                }}
              />

              {/* Engpass vertical line */}
              {showEngpass && (
                <ReferenceLine
                  x={engpassXLabel}
                  stroke="#DC2626"
                  strokeDasharray="4 3"
                  strokeWidth={1}
                  label={{
                    value: "Engpass",
                    position: "insideTopRight",
                    fill: "#DC2626",
                    fontSize: 9,
                    fontFamily: "sans-serif",
                    dx: 4,
                  }}
                />
              )}

              {/* Invisible base for the confidence band stack */}
              <Area
                type="monotone"
                dataKey="lower"
                stackId="conf"
                fill="transparent"
                stroke="none"
              />
              {/* Visible P10→P90 band */}
              <Area
                type="monotone"
                dataKey="band"
                stackId="conf"
                fill="url(#bandFill)"
                stroke="none"
              />

              {/* Ghost: base scenario when what-if is active */}
              {bergmannDay !== null && (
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

              {/* Main P50 forecast line */}
              <Line
                type="monotone"
                dataKey="p50"
                stroke="#1C1C1E"
                strokeWidth={2}
                dot={(props: any) => {
                  const { cx, cy, payload, index } = props;
                  if (payload.day === 13 && payload.p50 < 15000) {
                    return (
                      <g key={`dot-${index}`}>
                        <circle cx={cx} cy={cy} r={7} fill="white" stroke="#DC2626" strokeWidth={2} />
                        <circle cx={cx} cy={cy} r={3} fill="#DC2626" />
                      </g>
                    );
                  }
                  return <g key={`dot-${index}`} />;
                }}
                activeDot={{ r: 4, fill: "#1C1C1E", stroke: "white", strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Decision cards */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-[#1C1C1E]">
              Entscheidungsradar
            </h2>
            <span className="text-[11px] text-[#9CA3AF]">
              3 Hinweise · nach Dringlichkeit
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {CARDS.map((card) => {
              const red = card.color === "red";
              return (
                <div
                  key={card.id}
                  onClick={() => card.clickable && setModalOpen(true)}
                  className={`bg-white rounded-2xl border p-5 transition-all group select-none ${
                    card.clickable
                      ? "cursor-pointer hover:shadow-lg hover:shadow-black/[0.06]"
                      : "cursor-default"
                  } ${red ? "border-red-100" : "border-amber-100"}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div
                      className={`p-2 rounded-xl ${
                        red
                          ? "bg-red-50 text-red-500"
                          : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      <card.Icon size={16} />
                    </div>
                    {card.clickable && (
                      <span className="text-[#D1D5DB] group-hover:text-[#6B7280] transition-colors mt-1">
                        <ChevronRight size={15} />
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] font-medium text-[#1C1C1E] mb-3 leading-snug">
                    {card.title}
                  </p>
                  <div className="mb-3">
                    <span className="font-mono font-semibold text-xl text-[#1C1C1E] tracking-tight">
                      {card.metric}
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] ml-1.5">
                      {card.sub}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        red
                          ? "text-red-600 bg-red-50"
                          : "text-amber-700 bg-amber-50"
                      }`}
                    >
                      {card.badge}
                    </span>
                    {card.clickable && (
                      <span className="text-[11px] text-[#C4C4C4] group-hover:text-[#9CA3AF] transition-colors">
                        Details →
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Was wäre wenn */}
        <div className="bg-white rounded-2xl border border-black/[0.05] px-6 py-5">
          <div className="flex items-center gap-2.5 mb-0.5">
            <div
              className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0"
              style={{ backgroundColor: "#F5C518", color: "#1C1C1E" }}
            >
              ?
            </div>
            <h2 className="font-semibold text-[#1C1C1E]">Was wäre, wenn?</h2>
          </div>
          <p className="text-[13px] text-[#9CA3AF] mb-5 ml-[28px]">
            Wann zahlt Bergmann AG die ausstehende Rechnung?
          </p>

          <div className="flex flex-wrap gap-2 mb-4">
            {WHAT_IF_OPTIONS.map((opt) => {
              const active = bergmannDay === opt.days;
              return (
                <button
                  key={opt.label}
                  onClick={() => setBergmannDay(opt.days)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                    active
                      ? "text-white border-[#1C1C1E]"
                      : "bg-white text-[#1C1C1E] border-black/[0.10] hover:border-black/[0.18] hover:bg-[#F7F7F7]"
                  }`}
                  style={active ? { backgroundColor: "#1C1C1E" } : {}}
                >
                  {opt.label}
                  {opt.safe && (
                    <span
                      className="ml-1.5 text-[10px] font-semibold"
                      style={{ color: active ? "#86EFAC" : "#16A34A" }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className={`rounded-xl p-4 flex items-start gap-3 border transition-all ${
              message.ok
                ? "bg-green-50 border-green-100"
                : message.amber
                ? "bg-[#FFFBEB] border-[#F5C518]/40"
                : "bg-red-50 border-red-100"
            }`}
          >
            {message.ok ? (
              <CheckCircle2
                size={17}
                className="text-green-500 mt-0.5 shrink-0"
              />
            ) : (
              <AlertTriangle
                size={17}
                className={`mt-0.5 shrink-0 ${
                  message.amber ? "text-amber-500" : "text-red-500"
                }`}
              />
            )}
            <p
              className={`text-sm leading-relaxed ${
                message.ok
                  ? "text-green-800"
                  : message.amber
                  ? "text-amber-900"
                  : "text-red-800"
              }`}
            >
              {message.text}
            </p>
          </div>
        </div>

        <p className="text-center text-[11px] text-[#C4C4C4] pb-2">
          Financial Decision Radar · Liquiditätsanalyse für Schweizer KMU · Prototyp
        </p>
      </main>

      {modalOpen && <DetailModal onClose={() => setModalOpen(false)} />}
    </div>
  );
}
