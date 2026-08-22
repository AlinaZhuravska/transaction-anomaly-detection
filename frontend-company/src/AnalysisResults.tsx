import { useEffect, useMemo, useRef, useState } from "react";
import { predictAccountCsv } from "./anomaly-api";
import type { AccountKind, MlAnalysisResponse, MlTransaction } from "./anomaly-data";

type ResultFilter = "anomalies" | "all";

interface AccountAnalysis {
  fileName: string;
  response: MlAnalysisResponse;
}

const accountLabels: Record<AccountKind, string> = {
  private: "Private Account",
  corporate: "Corporate Account",
};

function numeric(value: number | null): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function score(value: number | null): number {
  return Math.min(100, Math.max(0, numeric(value) * 100));
}

function formatScore(value: number | null): string {
  return `${score(value).toFixed(1)} / 100`;
}

function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null || !Number.isFinite(amount)) return "Amount unavailable";
  const safeCurrency = currency?.trim().toUpperCase();
  if (!safeCurrency) return new Intl.NumberFormat("en-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

  try {
    return new Intl.NumberFormat("en-CH", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${safeCurrency} ${amount.toFixed(2)}`;
  }
}

function formatDate(value: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-CH", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function titleCase(value: string | null): string {
  if (!value) return "Transaction";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function counterparty(transaction: MlTransaction): string {
  const type = transaction.type?.toLowerCase();
  if (type === "expense") return transaction.target_label || transaction.name || "Unknown counterparty";
  if (type === "income") return transaction.source_label || transaction.name || "Unknown counterparty";
  if (type === "transfer") {
    return transaction.target_label || transaction.source_label || transaction.name || "Account transfer";
  }
  return transaction.target_label || transaction.source_label || transaction.name || "Unknown counterparty";
}

function reasons(transaction: MlTransaction): string[] {
  return (transaction.anomaly_reasons ?? []).filter((reason): reason is string => Boolean(reason?.trim()));
}

function reasonIcon(reason: string): string {
  const lower = reason.toLowerCase();
  if (lower.includes("amount") || lower.includes("high")) return "↑";
  if (lower.includes("several") || lower.includes("repeated") || lower.includes("same day")) return "↻";
  if (lower.includes("time") || lower.includes("interval")) return "◷";
  return "!";
}

function Agreement({ transaction, modelCount }: { transaction: MlTransaction; modelCount: number }) {
  const agreement = Math.min(modelCount, Math.max(0, Math.round(numeric(transaction.model_agreement))));
  return (
    <span className="agreement" aria-label={`${agreement} of ${modelCount} models agree`}>
      <span className="agreement-dots" aria-hidden="true">
        {Array.from({ length: modelCount }, (_, index) => <i className={index < agreement ? "active" : ""} key={index} />)}
      </span>
      <strong>{agreement} / {modelCount}</strong><small>models</small>
    </span>
  );
}

function TechnicalDetails({ transaction, models }: { transaction: MlTransaction; models: string[] }) {
  const modelScores = [transaction.isolation_score, transaction.lof_score, transaction.pca_score];
  return (
    <details className="technical-details">
      <summary>Technical details <span>Model scores and transaction metadata</span></summary>
      <div className="technical-score-list">
        {models.map((model, index) => (
          <div key={model}><span>{model}</span><strong>{formatScore(modelScores[index] ?? null)}</strong></div>
        ))}
      </div>
      <dl className="metadata-grid">
        <div><dt>Source</dt><dd>{transaction.source_label || "Not provided"}</dd></div>
        <div><dt>Target</dt><dd>{transaction.target_label || "Not provided"}</dd></div>
        <div><dt>Status</dt><dd>{transaction.status || "Not provided"}</dd></div>
        <div><dt>Base currency</dt><dd>{transaction.base_currency || "Not provided"}</dd></div>
        <div><dt>Exchange rate</dt><dd>{transaction.exchange_rate === null ? "Not provided" : transaction.exchange_rate.toFixed(4)}</dd></div>
        <div><dt>Base amount</dt><dd>{formatMoney(transaction.base_amount, transaction.base_currency)}</dd></div>
        <div><dt>Source ID</dt><dd>{transaction.source_id || "Not provided"}</dd></div>
        <div><dt>Target ID</dt><dd>{transaction.target_id || "Not provided"}</dd></div>
      </dl>
    </details>
  );
}

function TransactionDrawer({ transaction, models, onClose }: { transaction: MlTransaction; models: string[]; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const transactionReasons = reasons(transaction);
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="transaction-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header className="drawer-header">
          <div><p className="eyebrow">Transaction explainability</p><h2 id="drawer-title">{counterparty(transaction)}</h2><p>{formatDate(transaction.transaction_date)} · {titleCase(transaction.type)}</p></div>
          <button type="button" onClick={onClose} aria-label="Close transaction details">×</button>
        </header>

        <section className="drawer-transaction-summary" aria-label="Transaction summary">
          <div><small>Amount</small><strong>{formatMoney(transaction.amount, transaction.currency)}</strong></div>
          <div><small>Transaction type</small><strong>{titleCase(transaction.type)}</strong></div>
          <div><small>Status</small><strong>{transaction.status || "Not provided"}</strong></div>
        </section>

        <section className="drawer-signal-grid">
          <article><small>Anomaly score</small><strong>{formatScore(transaction.consensus_anomaly_score)}</strong><p>Relative to this account&apos;s normal transaction behaviour.</p></article>
          <article><small>Model agreement</small><Agreement transaction={transaction} modelCount={models.length} /><p>Independent detection perspectives with a strong signal.</p></article>
        </section>

        <section className="drawer-reasons">
          <p className="eyebrow">Why was this flagged?</p>
          {transactionReasons.length > 0 ? (
            <ul>{transactionReasons.map((reason, index) => <li key={`${reason}-${index}`}><span aria-hidden="true">{reasonIcon(reason)}</span><p>{reason}</p></li>)}</ul>
          ) : <p className="neutral-copy">No strong anomaly reason was returned for this transaction.</p>}
          {transaction.anomaly_description && <p className="anomaly-description">{transaction.anomaly_description}</p>}
        </section>

        <div className="decision-note"><strong>Anomaly ≠ fraud</strong><p>This does not mean fraud, but the transaction may be worth reviewing. The system supports a human decision; it does not make one.</p></div>
        <TechnicalDetails transaction={transaction} models={models} />
      </aside>
    </div>
  );
}

export function AnalysisResults() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [account, setAccount] = useState<AccountKind>("corporate");
  const [analyses, setAnalyses] = useState<Record<AccountKind, AccountAnalysis | null>>({ private: null, corporate: null });
  const [filter, setFilter] = useState<ResultFilter>("anomalies");
  const [selected, setSelected] = useState<MlTransaction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = analyses[account];

  const anomalies = useMemo(() => (
    current?.response.transactions
      .filter((transaction) => transaction.is_anomaly)
      .sort((left, right) => numeric(left.anomaly_rank) - numeric(right.anomaly_rank)) ?? []
  ), [current]);

  const tableTransactions = useMemo(() => {
    if (!current) return [];
    if (filter === "anomalies") return anomalies;
    return [...current.response.transactions].sort((left, right) => {
      if (left.is_anomaly !== right.is_anomaly) return left.is_anomaly ? -1 : 1;
      return numeric(left.anomaly_rank) - numeric(right.anomaly_rank);
    });
  }, [anomalies, current, filter]);

  const highestScore = current
    ? Math.max(0, ...current.response.transactions.map((transaction) => score(transaction.consensus_anomaly_score)))
    : 0;

  const selectAccount = (next: AccountKind) => {
    setAccount(next);
    setFilter("anomalies");
    setSelected(null);
    setError(null);
  };

  const analyzeFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const response = await predictAccountCsv(file);
      setAnalyses((existing) => ({ ...existing, [account]: { fileName: file.name, response } }));
      setFilter("anomalies");
    } catch {
      setError("The ML analysis could not be loaded. Confirm that the Python service is running and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="analysis-results-page">
      <section className="results-header">
        <div><p className="eyebrow">Multi-model anomaly detection</p><h1>Transaction analysis results</h1><p>Independent detection models rank unusual behaviour and explain which transactions deserve human attention.</p></div>
        <div className="results-header-actions">
          <div className="account-switch" role="group" aria-label="Account being analyzed">
            {(Object.keys(accountLabels) as AccountKind[]).map((kind) => <button type="button" className={account === kind ? "active" : ""} aria-pressed={account === kind} onClick={() => selectAccount(kind)} key={kind}>{accountLabels[kind]}</button>)}
          </div>
          <input ref={inputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) void analyzeFile(file); event.currentTarget.value = ""; }} />
          <button className="button-primary analyze-button" type="button" disabled={loading} onClick={() => inputRef.current?.click()}>{loading ? "Analysing…" : current ? "Analyse another CSV" : "Analyse account CSV"}</button>
        </div>
      </section>

      <div className="account-context"><span>{accountLabels[account]}</span><strong>{current?.fileName ?? "No analysis loaded"}</strong><small>Datasets are analysed independently and are never merged.</small></div>
      {error && <p className="results-error" role="alert">{error}</p>}

      {current ? (
        <>
          <section className="results-kpis" aria-label="Analysis summary">
            <article><small>Transactions analysed</small><strong>{current.response.total_transactions.toLocaleString("en-CH")}</strong><span>Account records processed</span></article>
            <article><small>Anomalies detected</small><strong>{anomalies.length.toLocaleString("en-CH")}</strong><span>Transactions requiring attention</span></article>
            <article><small>Highest anomaly score</small><strong>{highestScore.toFixed(1)} <em>/ 100</em></strong><span>Relative unusualness, not fraud risk</span></article>
            <article><small>Detection models</small><strong>{current.response.models.length}</strong><span>{current.response.models.join(" · ")}</span></article>
          </section>

          <section className="anomalies-panel">
            <header className="results-table-heading">
              <div><p className="eyebrow">Ranked review queue</p><h2>{filter === "anomalies" ? "Detected anomalies" : "All transactions"}</h2><p>Anomaly scores measure unusualness relative to this account&apos;s normal transaction behaviour.</p></div>
              <div className="results-filter" role="group" aria-label="Transaction results filter"><button type="button" className={filter === "anomalies" ? "active" : ""} aria-pressed={filter === "anomalies"} onClick={() => setFilter("anomalies")}>Detected anomalies <span>{anomalies.length}</span></button><button type="button" className={filter === "all" ? "active" : ""} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All transactions <span>{current.response.transactions.length}</span></button></div>
            </header>

            <div className="results-table-wrap">
              <table className="results-table">
                <thead><tr><th>Rank</th><th>Transaction / counterparty</th><th>Date</th><th>Type</th><th>Amount</th><th><span title="Relative to this account's normal transaction behaviour.">Anomaly score ⓘ</span></th><th>Model agreement</th><th>Reason</th><th>Action</th></tr></thead>
                <tbody>
                  {tableTransactions.map((transaction, index) => {
                    const transactionReasons = reasons(transaction);
                    return (
                      <tr className={transaction.is_anomaly ? "anomaly-row" : "normal-row"} key={`${transaction.source_id}-${transaction.target_id}-${transaction.transaction_date}-${transaction.anomaly_rank}-${index}`}>
                        <td><strong className="rank-value">{transaction.is_anomaly && transaction.anomaly_rank !== null ? `#${transaction.anomaly_rank}` : "—"}</strong></td>
                        <td><strong>{counterparty(transaction)}</strong><small>{transaction.description || transaction.name || "Bank transaction"}</small></td>
                        <td>{formatDate(transaction.transaction_date)}</td>
                        <td><span className="type-chip">{titleCase(transaction.type)}</span></td>
                        <td><strong className="money-value">{formatMoney(transaction.amount, transaction.currency)}</strong></td>
                        <td><strong className={transaction.is_anomaly ? "score-value" : "neutral-score"}>{formatScore(transaction.consensus_anomaly_score)}</strong></td>
                        <td><Agreement transaction={transaction} modelCount={current.response.models.length} /></td>
                        <td>{transactionReasons.length > 0 ? <span className="reason-preview"><i aria-hidden="true">{reasonIcon(transactionReasons[0])}</i><span>{transactionReasons[0]}</span>{transactionReasons.length > 1 && <b>+{transactionReasons.length - 1}</b>}</span> : <span className="neutral-copy">No strong anomaly detected</span>}</td>
                        <td><button className="view-details-button" type="button" onClick={() => setSelected(transaction)}>View details</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {tableTransactions.length === 0 && <div className="no-results"><strong>No detected anomalies</strong><p>The models did not return any transactions requiring attention for this account.</p></div>}
            </div>
          </section>

          <section className="product-message"><div className="model-story"><span aria-hidden="true">{current.response.models.length}×</span><p><strong>{current.response.models.length} perspectives, one review queue.</strong> {current.response.models.join(", ")} examine behaviour differently. Agreement makes uncertainty visible to the reviewer.</p></div><div className="fraud-message"><strong>Anomaly ≠ fraud</strong><p>This dashboard supports human review. It never automatically classifies a transaction as fraudulent.</p></div></section>
        </>
      ) : (
        <section className="results-empty">
          <span aria-hidden="true">↗</span><div><p className="eyebrow">Ready for analysis</p><h2>Load the {accountLabels[account].toLowerCase()} transaction history</h2><p>The complete response stays available internally. This dashboard presents only the information a reviewer needs.</p></div><button className="button-primary" type="button" onClick={() => inputRef.current?.click()}>Choose CSV file</button>
        </section>
      )}

      {selected && current && <TransactionDrawer transaction={selected} models={current.response.models} onClose={() => setSelected(null)} />}
    </div>
  );
}
