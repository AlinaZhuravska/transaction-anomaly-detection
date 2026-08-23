import { Component, computed, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AccountKind, MlAnalysisResponseDto, MlTransactionDto } from './company-anomaly.models';
import { CompanyAnomalyService } from './company-anomaly.service';

interface AccountAnalysis {
  readonly fileName: string;
  readonly response: MlAnalysisResponseDto;
}

interface ModelResult {
  readonly label: string;
  readonly score: number | null;
}

@Component({
  selector: 'app-company-model-data',
  styleUrl: './company-model-data.scss',
  templateUrl: './company-model-data.html',
})
export class CompanyModelData {
  private readonly api = inject(CompanyAnomalyService);
  private readonly destroyRef = inject(DestroyRef);

  readonly backToAlert = output<void>();

  protected readonly account = signal<AccountKind>('corporate');
  protected readonly analyses = signal<Record<AccountKind, AccountAnalysis | null>>({ private: null, corporate: null });
  protected readonly filter = signal<'anomalies' | 'all'>('anomalies');
  protected readonly query = signal('');
  protected readonly selected = signal<MlTransactionDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly current = computed(() => this.analyses()[this.account()]);
  protected readonly anomalies = computed(() => this.sorted(this.current()?.response.transactions ?? []).filter((item) => item.is_anomaly));
  protected readonly visibleTransactions = computed(() => {
    const current = this.current();
    if (!current) return [];
    const source = this.filter() === 'anomalies' ? this.anomalies() : this.sorted(current.response.transactions);
    const query = this.query().trim().toLowerCase();
    if (!query) return source;
    return source.filter((item) => [item.name, item.source_label, item.target_label, item.description, item.type]
      .some((value) => value?.toLowerCase().includes(query)));
  });
  protected readonly highestScore = computed(() => Math.max(0, ...((this.current()?.response.transactions ?? [])
    .map((item) => this.scorePercent(item.consensus_anomaly_score)))));
  protected readonly averageScore = computed(() => {
    const items = this.current()?.response.transactions ?? [];
    if (!items.length) return 0;
    return items.reduce((total, item) => total + this.scorePercent(item.consensus_anomaly_score), 0) / items.length;
  });
  protected readonly fullAgreement = computed(() => {
    const modelCount = this.current()?.response.models.length ?? 0;
    return (this.current()?.response.transactions ?? []).filter((item) => this.agreement(item, modelCount) === modelCount).length;
  });
  protected readonly rawJson = computed(() => JSON.stringify(this.selected(), null, 2));

  constructor() {
    this.loadDefaultData();
  }

  protected selectAccount(account: AccountKind): void {
    this.account.set(account);
    this.filter.set('anomalies');
    this.query.set('');
    this.error.set(null);
    this.selected.set(this.firstResult(this.analyses()[account]?.response ?? null));
  }

  protected uploadCsv(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const account = this.account();
    this.loading.set(true);
    this.error.set(null);
    this.api.analyzeMlCsv(file)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.loading.set(false); input.value = ''; }))
      .subscribe({
        next: (response) => {
          this.analyses.update((existing) => ({ ...existing, [account]: { fileName: file.name, response } }));
          this.filter.set('anomalies');
          this.query.set('');
          this.selected.set(this.firstResult(response));
        },
        error: () => this.error.set('The company model service could not analyse this CSV. Confirm that it is running on port 8001, then try again.'),
      });
  }

  protected selectTransaction(transaction: MlTransactionDto): void {
    this.selected.set(transaction);
    globalThis.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  protected setFilter(filter: 'anomalies' | 'all'): void {
    this.filter.set(filter);
  }

  protected setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected accountLabel(account: AccountKind): string {
    return account === 'private' ? 'Private account' : 'Corporate account';
  }

  protected expectedFile(account: AccountKind): string {
    return account === 'private' ? 'jeanine_2025_Account1_2025.csv' : 'jeanine_2025_Account3_2025.csv';
  }

  protected counterparty(transaction: MlTransactionDto): string {
    const type = transaction.type?.toLowerCase();
    if (type === 'expense') return transaction.target_label || transaction.name || 'Unknown counterparty';
    if (type === 'income') return transaction.source_label || transaction.name || 'Unknown counterparty';
    return transaction.target_label || transaction.source_label || transaction.name || 'Account transfer';
  }

  protected modelResults(transaction: MlTransactionDto, models: readonly string[]): readonly ModelResult[] {
    const scores = [transaction.isolation_score, transaction.lof_score, transaction.pca_score];
    return models.map((label, index) => ({ label, score: scores[index] ?? null }));
  }

  protected agreement(transaction: MlTransactionDto, modelCount: number): number {
    return Math.min(modelCount, Math.max(0, Math.round(this.numeric(transaction.model_agreement))));
  }

  protected scorePercent(value: number | null): number {
    return Math.min(100, Math.max(0, this.numeric(value) * 100));
  }

  protected formatScore(value: number | null): string {
    return value === null ? 'Not provided' : `${this.scorePercent(value).toFixed(1)} / 100`;
  }

  protected formatMoney(amount: number | null, currency: string | null): string {
    if (amount === null || !Number.isFinite(amount)) return 'Not provided';
    const normalized = currency?.trim().toUpperCase();
    if (!normalized) return amount.toFixed(2);
    try {
      return new Intl.NumberFormat('en-CH', { style: 'currency', currency: normalized }).format(amount);
    } catch {
      return `${normalized} ${amount.toFixed(2)}`;
    }
  }

  protected formatDate(value: string | null): string {
    if (!value) return 'Not provided';
    const date = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-CH', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  }

  protected titleCase(value: string | null): string {
    return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : 'Not provided';
  }

  protected value(value: string | number | boolean | null): string {
    if (value === null || value === '') return 'Not provided';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return String(value);
  }

  private sorted(items: readonly MlTransactionDto[]): readonly MlTransactionDto[] {
    return [...items].sort((left, right) => {
      if (left.is_anomaly !== right.is_anomaly) return left.is_anomaly ? -1 : 1;
      return this.numeric(left.anomaly_rank) - this.numeric(right.anomaly_rank);
    });
  }

  private firstResult(response: MlAnalysisResponseDto | null): MlTransactionDto | null {
    if (!response) return null;
    return this.sorted(response.transactions)[0] ?? null;
  }

  private numeric(value: number | null): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private loadDefaultData(): void {
    this.loading.set(true);
    this.api.getDefaultModelData()
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.analyses.update((existing) => ({
            ...existing,
            corporate: { fileName: this.expectedFile('corporate'), response },
          }));
          this.selected.set(this.firstResult(response));
        },
        error: () => this.error.set('The company model service is unavailable. Start backend-company on port 8001 and try again.'),
      });
  }
}
