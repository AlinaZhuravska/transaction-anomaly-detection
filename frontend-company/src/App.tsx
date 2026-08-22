import { useEffect, useRef, useState, type ReactNode } from "react";
import { analyzeAccountCsv, isApiConfigured, loadDefaultAnalysis } from "./anomaly-api";
import {
  anomalyReview,
  type AnomalyReview,
  type CompanyUser,
  type TransactionRecord,
  type ViewId,
} from "./anomaly-data";

const viewOrder: ViewId[] = ["overview", "accounts", "transactions", "anomaly"];

const navigation: { id: ViewId; label: string; step: string }[] = [
  { id: "overview", label: "Company", step: "Alert" },
  { id: "accounts", label: "Accounts", step: "Account" },
  { id: "transactions", label: "Activity", step: "Transactions" },
  { id: "anomaly", label: "Alerts", step: "Evidence" },
];

function StatusChip({ status }: { status: CompanyUser["status"] }) {
  const label = status === "anomaly" ? "Anomaly detected" : status === "settled" ? "Settled" : "Reference data";
  return <span className={`status-chip status-${status}`}>{label}</span>;
}

function Brand() {
  return <span className="brand" aria-label="Pulse Bank"><span>Pulse</span> <strong>Bank</strong></span>;
}

function Header({ view, onNavigate, administrator }: { view: ViewId; onNavigate: (id: ViewId) => void; administrator: string }) {
  return (
    <header className="bank-header">
      <button className="brand-button" onClick={() => onNavigate("overview")}><Brand /></button>
      <nav className="primary-nav" aria-label="Primary navigation">
        {navigation.map((item) => (
          <button
            className={view === item.id ? "active" : ""}
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-current={view === item.id ? "page" : undefined}
          >
            {item.label}
            {item.id === "anomaly" && <span className="alert-count">1</span>}
          </button>
        ))}
      </nav>
      <div className="admin-id"><strong>{administrator}</strong><span>Bank administrator</span></div>
    </header>
  );
}

function ReviewRail({ view, onNavigate }: { view: ViewId; onNavigate: (id: ViewId) => void }) {
  const current = viewOrder.indexOf(view);
  return (
    <div className="review-rail" aria-label="Review progress">
      {navigation.map((item, index) => (
        <button key={item.id} className={index <= current ? "reached" : ""} onClick={() => onNavigate(item.id)}>
          <span>{index + 1}</span><small>{item.step}</small>
        </button>
      ))}
    </div>
  );
}

function ScreenHeading({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return (
    <section className="screen-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="subtle">{description}</p></div>
      {children && <div className="heading-actions">{children}</div>}
    </section>
  );
}

function Metric({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className="metric"><span>{label}</span><strong className={accent ? "accent-text" : ""}>{value}</strong></div>;
}

function OverviewScreen({ review, onNavigate, onUpload, uploadState }: {
  review: AnomalyReview;
  onNavigate: (id: ViewId) => void;
  onUpload: (file: File) => void;
  uploadState: "idle" | "loading" | "loaded" | "error";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { alert, analysis, company, dataset } = review;

  return (
    <div className="view-stack">
      <ScreenHeading
        eyebrow="Company monitoring"
        title={`${company.name} · Account portfolio`}
        description="One company-level alert is linked to Account3. Review follows the affected account only."
      >
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUpload(file);
          }}
        />
        <button className="button-secondary" onClick={() => inputRef.current?.click()}>{uploadState === "loading" ? "Analyzing…" : "Load account CSV"}</button>
        <span className="mode-pill">{isApiConfigured ? (analysis.mode === "live" ? "Live analysis" : "API snapshot") : "Model snapshot"}</span>
      </ScreenHeading>

      <section className="account-summary-grid" aria-label="Company account summary">
        <article className="summary-card"><span className="account-token">NI</span><div><strong>{company.name}</strong><small>Corporate account portfolio</small></div><b>{review.users.length} users</b></article>
        <article className="summary-card summary-alert"><span className="account-token">A3</span><div><strong>Account3</strong><small>KK-Konto · anomaly found</small></div><b>Rank #1</b></article>
        <article className="summary-card"><span className="account-token">261</span><div><strong>2025 history</strong><small>{dataset.columns} CSV fields</small></div><b>{dataset.rows} rows</b></article>
      </section>

      <section className="company-strip">
        <div><p className="eyebrow">Selected company history</p><h2>{company.name} · monitored accounts</h2><p>{dataset.fileName}</p></div>
        <div className="strip-metrics">
          <Metric label="Transactions" value={`${dataset.rows}`} />
          <Metric label="Reference period" value={dataset.period} />
          <Metric label="Top consensus" value={alert.consensus.toFixed(3)} accent />
        </div>
        <div className="warning-tape">Anomaly detected · Review required</div>
      </section>

      <section className="overview-focus">
        <div className="account-card" aria-label="Account3 account card">
          <div className="card-orbit" /><Brand /><span className="card-kicker">Account data</span><span className="card-chip" />
          <strong>ACCOUNT3</strong><small>JANE DOE · KK-KONTO</small>
        </div>
        <div className="account-copy">
          <span className="mode-pill">{analysis.modelVersion}</span>
          <h2>Account3 · KK-Konto</h2>
          <p>{dataset.rows} transactions · {dataset.period} account history</p>
          <p className="subtle">The ensemble linked the alert to activity in this account. No user or card identifier is present in the source CSV.</p>
          <div className="inline-metrics"><Metric label="Anomaly rank" value={`#${alert.rank} of ${alert.population}`} /><Metric label="Model agreement" value={`${alert.agreement} / 3`} /></div>
          <button className="button-secondary" onClick={() => onNavigate("accounts")}>Open account review</button>
        </div>
        <article className="alert-card">
          <div>
            <p className="eyebrow coral">Anomaly detected</p><h2>Unusual {alert.merchant} expense</h2>
            <div className="chip-row"><span className="status-chip status-anomaly">{alert.date}</span><span className="status-chip status-reference">Rank #1 of {alert.population}</span></div>
            <p>{alert.amount} expense from Account3 to {alert.merchant}. Consensus {alert.consensus.toFixed(3)}; human review is required.</p>
            <p className="disclaimer">Relative unusualness — not a fraud verdict.</p>
          </div>
          <button className="button-primary" onClick={() => onNavigate("anomaly")}>View anomaly details</button>
        </article>
      </section>
    </div>
  );
}

function CompanyUsersScreen({ review, onNavigate }: { review: AnomalyReview; onNavigate: (id: ViewId) => void }) {
  return (
    <div className="view-stack">
      <ScreenHeading
        eyebrow="Company directory"
        title="Company users"
        description={`${review.company.account} is mapped to ${review.company.affectedUser} by the Nivo AG directory; the anomaly itself comes from the transaction model.`}
      ><Metric label="Open alerts" value="1 review required" accent /></ScreenHeading>
      <section className="table-panel">
        <div className="panel-heading"><div><h2>Users and linked accounts</h2><p>Sorted by alert relevance · company directory joined to model output</p></div><span className="mode-pill">All users · {review.users.length}</span></div>
        <div className="data-table account-table">
          <div className="table-head"><span>User</span><span>Role & access</span><span>Linked account</span><span>Recent activity</span><span>Status</span><span>Action</span></div>
          {review.users.map((user) => (
            <article className={`table-row ${user.status === "anomaly" ? "row-anomaly" : ""}`} key={user.id}>
              <div className="entity-cell"><span className="account-token">{user.initials}</span><div><strong>{user.name}</strong><small>{user.status === "anomaly" ? "Account owner" : "Company user"}</small></div></div>
              <div><strong>{user.role}</strong><small>{user.access}</small></div>
              <div><strong>{user.account}</strong><small>{user.status === "anomaly" ? "directory account_id → Account3" : "Company directory"}</small></div>
              <div><strong className={user.status === "anomaly" ? "coral-text" : ""}>{user.activity}</strong><small>{user.amount} · {user.detail}</small></div>
              <div><StatusChip status={user.status} /></div>
              <div><button className={user.status === "anomaly" ? "button-primary compact" : "button-secondary compact"} onClick={() => user.status === "anomaly" && onNavigate("transactions")}>{user.status === "anomaly" ? "Review user" : "View user"}</button></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function TransactionRow({ transaction, onReview }: { transaction: TransactionRecord; onReview: () => void }) {
  return (
    <article className={`table-row transaction-row ${transaction.status === "anomaly" ? "row-anomaly" : ""}`}>
      <div><strong>{transaction.title}</strong><small>{transaction.type} · target: {transaction.target}</small></div>
      <div><strong>{transaction.source}</strong><small>source_id · source_label</small></div>
      <div><strong>{transaction.date}</strong><small>target_label: {transaction.target}</small></div>
      <div><strong className={transaction.status === "anomaly" ? "coral-text" : ""}>{transaction.amount}</strong><small>Base {transaction.baseAmount}</small></div>
      <div><StatusChip status={transaction.status} /></div>
      <div><button className={transaction.status === "anomaly" ? "button-primary compact" : "button-secondary compact"} onClick={transaction.status === "anomaly" ? onReview : undefined}>{transaction.status === "anomaly" ? "Review" : "Details"}</button></div>
    </article>
  );
}

function TransactionsScreen({ review, onNavigate }: { review: AnomalyReview; onNavigate: (id: ViewId) => void }) {
  return (
    <div className="view-stack">
      <section className="account-attribution">
        <div><p className="eyebrow">Flagged user</p><div className="entity-cell large"><span className="account-token">JD</span><div><h1>{review.company.affectedUser}</h1><small>Finance manager · Account3 owner</small></div></div></div>
        <div className="attribution-note"><p className="eyebrow">Alert attribution</p><h2>Detected in Account3 transaction history</h2><p>Model link: source_id Account3 and source_label KK-Konto. User link: Account3 owner from the company directory.</p></div>
        <div className="attribution-alert"><div><p className="eyebrow coral">Anomaly detected</p><strong>{review.alert.merchant}</strong><small>{review.alert.date}</small></div><strong className="coral-text">{review.alert.amount}</strong></div>
      </section>
      <section className="table-panel">
        <div className="panel-heading"><div><h2>Recent transactions</h2><p>Account3 · KK-Konto · CSV account history</p></div><div className="chip-row"><span className="mode-pill">Through 02 May 2025</span><span className="mode-pill">All types</span></div></div>
        <div className="data-table transaction-table">
          <div className="table-head"><span>Transaction & type</span><span>Source</span><span>Date & target</span><span>Amount</span><span>Status</span><span>Action</span></div>
          {review.transactions.map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} onReview={() => onNavigate("anomaly")} />)}
        </div>
      </section>
    </div>
  );
}

function ScoreBar({ label, value, coral = false }: { label: string; value: number; coral?: boolean }) {
  return <div className="score-row"><div><span>{label}</span><strong className={coral ? "coral-text" : "accent-text"}>{value.toFixed(3)}</strong></div><div className="score-track"><span className={coral ? "coral-bar" : ""} style={{ width: `${value * 100}%` }} /></div></div>;
}

function AnomalyScreen({ review }: { review: AnomalyReview }) {
  const { alert, analysis, company, dataset, evidence, scores } = review;
  const selectedTransaction = review.transactions[0];

  return (
    <div className="view-stack">
      <section className="anomaly-hero-grid">
        <article className="hero-card hero-alert"><p className="eyebrow coral">Anomaly details</p><h1>{alert.title} <span className="status-chip status-anomaly">Anomaly</span></h1><strong className="hero-amount">{alert.amount}</strong><p>Expense · {dataset.account}</p><small>{alert.date} · Settled</small></article>
        <article className="hero-card"><p className="eyebrow">Relative anomaly score</p><div className="consensus-line"><strong>{alert.consensus.toFixed(3)}</strong><span className="mode-pill">Rank #1 of {alert.population}</span></div><p>Relative unusualness — not a fraud verdict</p><div className="score-track consensus"><span style={{ width: `${alert.consensus * 100}%` }} /></div><small>Model agreement {alert.agreement} / 3 · 2025 reference population</small></article>
        <article className="hero-card"><p className="eyebrow">Transaction path</p><h2>KK-Konto → {alert.merchant}</h2><dl className="compact-data"><div><dt>Source</dt><dd>Account3 · KK-Konto</dd></div><div><dt>Target</dt><dd>{alert.merchant} · merchant label</dd></div></dl><span className="status-chip status-anomaly">No geo data</span><small>Coordinates not provided by source dataset.</small></article>
      </section>

      <section className="analytics-panel">
        <article className="analytics-card score-card">
          <div className="panel-heading"><div><h2>Model score comparison</h2><p>Higher values mean the transaction ranks as more unusual within {alert.population} records.</p></div><span className="mode-pill">Percentile 0–1</span></div>
          <ScoreBar label="Isolation Forest · global outlier" value={scores.isolationForest} coral />
          <ScoreBar label="LOF · local neighbourhood" value={scores.localOutlierFactor} coral />
          <ScoreBar label="PCA reconstruction · feature structure" value={scores.pcaReconstruction} />
          <div className="scale"><span>less unusual</span><span>more unusual</span></div>
        </article>
        <article className="analytics-card agreement-card">
          <div className="panel-heading"><div><h2>Model agreement</h2><p>Agreement counts detectors above the 0.90 review threshold.</p></div><span className="mode-pill">{alert.agreement} / 3 detectors</span></div>
          <ul className="detector-list"><li><i className="coral-dot" />Isolation Forest <strong className="coral-text">{scores.isolationForest.toFixed(3)}</strong></li><li><i className="coral-dot" />LOF <strong className="coral-text">{scores.localOutlierFactor.toFixed(3)}</strong></li><li><i />PCA reconstruction <strong>{scores.pcaReconstruction.toFixed(3)}</strong></li></ul>
          <div className="explanation"><strong>Why it was highlighted</strong><p>{alert.agreement} of 3 detectors rank this expense as highly unusual within {company.name}&apos;s 2025 Account3 history. The data contains {evidence.matchingTransactions} matching high-value charges on the same date. Review is required; the system does not determine fraud.</p></div>
        </article>
        <article className="analytics-card rank-card">
          <div className="panel-heading"><div><h2>Relative rank</h2><p>Reference population: {company.name} · Account3 · {alert.population} transactions from {dataset.period}</p></div><small>Descending consensus score</small></div>
          <div className="rank-layout"><div className="rank-copy"><strong>#{alert.rank}</strong><span>of {alert.population} transactions</span><em>Highest consensus tier</em><small>Consensus {alert.consensus.toFixed(3)}</small></div><div className="rank-bars" aria-label="Top ten anomaly score ranks">{evidence.topConsensusScores.map((score, index) => <div key={index}><span className={index === 0 ? "top-rank" : ""} style={{ height: `${score * 80}px` }} /><small>#{index + 1}</small></div>)}</div></div>
        </article>
        <article className="analytics-card data-card">
          <div className="panel-heading"><h2>Transaction data</h2><span className="eyebrow">CSV row · 15 fields</span></div>
          <dl className="data-grid">
            <div><dt>Type</dt><dd>{selectedTransaction.type}</dd></div><div><dt>Amount</dt><dd>{alert.amount}</dd></div>
            <div><dt>Source</dt><dd>{selectedTransaction.source}</dd></div><div><dt>Base amount</dt><dd>{alert.baseAmount}</dd></div>
            <div><dt>Transaction date</dt><dd>{alert.date}</dd></div><div><dt>Exchange rate</dt><dd>{alert.exchangeRate.toFixed(2)}</dd></div>
            <div><dt>Analysis mode</dt><dd>{analysis.mode}</dd></div><div><dt>Target</dt><dd>{selectedTransaction.target}</dd></div>
          </dl>
          <div className="feature-strip"><strong>Analysis evidence</strong><span>{evidence.matchingTransactions} matching charges</span><span>12 behavioural features</span><span>{analysis.featureSetVersion}</span></div>
          <p className="data-note">Location and coordinates are not provided by the source dataset.</p>
        </article>
      </section>
    </div>
  );
}

function Footer({ review }: { review: AnomalyReview }) {
  return <footer className="bank-footer"><div><Brand /><p>Anomaly review for {review.company.name} · Account3</p></div><div><span>Dataset</span><p>{review.dataset.rows} transactions · {review.dataset.columns} fields · {review.dataset.period}</p></div><div><span>Decision support</span><p>Human review required</p></div></footer>;
}

export default function App() {
  const [view, setView] = useState<ViewId>("overview");
  const [review, setReview] = useState<AnomalyReview>(anomalyReview);
  const [uploadState, setUploadState] = useState<"idle" | "loading" | "loaded" | "error">("idle");

  useEffect(() => {
    if (!isApiConfigured) return;

    let active = true;
    loadDefaultAnalysis()
      .then((result) => {
        if (active) setReview(result);
      })
      .catch(() => {
        if (active) setUploadState("error");
      });

    return () => {
      active = false;
    };
  }, []);

  const navigate = (id: ViewId) => {
    setView(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const upload = async (file: File) => {
    setUploadState("loading");
    try {
      setReview(await analyzeAccountCsv(file));
      setUploadState("loaded");
    } catch {
      setUploadState("error");
    }
  };

  return (
    <main className="app-shell">
      <div className="app-container">
        <Header view={view} onNavigate={navigate} administrator={review.company.bankAdministrator} />
        <ReviewRail view={view} onNavigate={navigate} />
        {view === "overview" && <OverviewScreen review={review} onNavigate={navigate} onUpload={upload} uploadState={uploadState} />}
        {view === "accounts" && <CompanyUsersScreen review={review} onNavigate={navigate} />}
        {view === "transactions" && <TransactionsScreen review={review} onNavigate={navigate} />}
        {view === "anomaly" && <AnomalyScreen review={review} />}
        {uploadState === "loaded" && <div className="toast" role="status">CSV loaded · analysis synchronized</div>}
        {uploadState === "error" && <div className="toast toast-error" role="alert">The analysis API could not process this file.</div>}
        <Footer review={review} />
      </div>
    </main>
  );
}
