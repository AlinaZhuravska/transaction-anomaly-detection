import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DashboardDto, MoneyDto, PulsePeriod } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { ClientSessionService } from '../core/auth/client-session.service';
import { formatMoney, toAttentionTransaction } from '../transactions';

type TrendTone = 'good' | 'attention' | 'neutral';
type SpendingAreaKey = 'housing' | 'health' | 'shopping' | 'transport' | 'food' | 'fees';

interface TrendInsight {
  readonly icon: string;
  readonly label: string;
  readonly detail: string;
  readonly value: string;
  readonly tone: TrendTone;
}

interface SpendingArea {
  readonly key: SpendingAreaKey;
  readonly label: string;
  readonly amount: MoneyDto;
  readonly percentage: number;
}

interface PeriodInsights {
  readonly label: string;
  readonly dataLabel: string;
  readonly income: MoneyDto;
  readonly expenses: MoneyDto;
  readonly netCashFlow: MoneyDto;
  readonly expenseShare: number;
  readonly normalCount: number;
  readonly standoutCount: number;
  readonly trends: readonly TrendInsight[];
  readonly spendingAreas: readonly SpendingArea[];
}

const money = (valueMinor: number): MoneyDto => ({ currency: 'CHF', valueMinor });

const PERIOD_INSIGHTS: Readonly<Record<PulsePeriod, PeriodInsights>> = {
  month: {
    label: '2025',
    dataLabel: '2025 settled transactions',
    income: money(9_703_200),
    expenses: money(4_636_500),
    netCashFlow: money(5_066_700),
    expenseShare: 47.8,
    normalCount: 227,
    standoutCount: 12,
    trends: [
      { icon: '↘', label: 'Spending', detail: 'Q4 average vs Q1', value: '↓ 29%', tone: 'good' },
      { icon: '≈', label: 'Recurring costs', detail: 'Scheduled costs stayed consistent', value: 'Stable', tone: 'neutral' },
      { icon: '↗', label: 'Income', detail: 'December · 13th salary', value: '↑ 100%', tone: 'attention' },
    ],
    spendingAreas: [
      { key: 'housing', label: 'Housing & utilities', amount: money(2_270_080), percentage: 49 },
      { key: 'health', label: 'Health', amount: money(1_080_200), percentage: 23.3 },
      { key: 'shopping', label: 'Shopping', amount: money(676_370), percentage: 14.6 },
      { key: 'transport', label: 'Transport & travel', amount: money(332_955), percentage: 7.2 },
      { key: 'food', label: 'Food & leisure', amount: money(209_895), percentage: 4.5 },
      { key: 'fees', label: 'Taxes & fees', amount: money(67_000), percentage: 1.4 },
    ],
  },
  '30d': {
    label: 'Last 30 days',
    dataLabel: '30 days ending 29 December 2025',
    income: money(1_492_800),
    expenses: money(351_680),
    netCashFlow: money(1_141_120),
    expenseShare: 23.6,
    normalCount: 19,
    standoutCount: 1,
    trends: [
      { icon: '↗', label: 'Spending', detail: 'Versus previous 30 days', value: '↑ 10.1%', tone: 'attention' },
      { icon: '≈', label: 'Recurring costs', detail: 'Scheduled costs unchanged', value: 'Stable', tone: 'neutral' },
      { icon: '↗', label: 'Income', detail: 'Includes 13th salary', value: '↑ 100%', tone: 'good' },
    ],
    spendingAreas: [
      { key: 'housing', label: 'Housing & utilities', amount: money(183_990), percentage: 52.3 },
      { key: 'health', label: 'Health', amount: money(98_200), percentage: 27.9 },
      { key: 'shopping', label: 'Shopping', amount: money(15_265), percentage: 4.3 },
      { key: 'transport', label: 'Transport & travel', amount: money(13_555), percentage: 3.9 },
      { key: 'food', label: 'Food & leisure', amount: money(15_670), percentage: 4.5 },
      { key: 'fees', label: 'Taxes & fees', amount: money(25_000), percentage: 7.1 },
    ],
  },
  '90d': {
    label: 'Last 90 days',
    dataLabel: '90 days ending 29 December 2025',
    income: money(2_985_600),
    expenses: money(984_720),
    netCashFlow: money(2_000_880),
    expenseShare: 33,
    normalCount: 51,
    standoutCount: 2,
    trends: [
      { icon: '↗', label: 'Spending', detail: 'Versus previous 90 days', value: '↑ 17.3%', tone: 'attention' },
      { icon: '≈', label: 'Recurring costs', detail: 'Scheduled costs unchanged', value: 'Stable', tone: 'neutral' },
      { icon: '↗', label: 'Income', detail: 'Includes 13th salary', value: '↑ 33.3%', tone: 'good' },
    ],
    spendingAreas: [
      { key: 'housing', label: 'Housing & utilities', amount: money(551_970), percentage: 56.1 },
      { key: 'health', label: 'Health', amount: money(294_600), percentage: 29.9 },
      { key: 'shopping', label: 'Shopping', amount: money(44_050), percentage: 4.5 },
      { key: 'transport', label: 'Transport & travel', amount: money(21_715), percentage: 2.2 },
      { key: 'food', label: 'Food & leisure', amount: money(47_385), percentage: 4.8 },
      { key: 'fees', label: 'Taxes & fees', amount: money(25_000), percentage: 2.5 },
    ],
  },
};

@Component({
  imports: [RouterLink],
  selector: 'app-overview',
  styleUrl: './overview.scss',
  templateUrl: './overview.html',
})
export class Overview {
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly session = inject(ClientSessionService);

  protected readonly dashboard = signal<DashboardDto | null>(null);
  protected readonly period = signal<PulsePeriod>('month');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly insights = computed(() => PERIOD_INSIGHTS[this.period()]);
  protected readonly attentionItems = computed(() =>
    this.dashboard()?.attentionTransactions.map(toAttentionTransaction) ?? [],
  );
  protected readonly firstAttentionId = computed(() => this.attentionItems()[0]?.id ?? null);
  protected readonly userInitial = computed(() => this.dashboard()?.user.firstName.charAt(0).toUpperCase() ?? 'P');
  protected readonly formatMoney = formatMoney;

  constructor() {
    this.loadDashboard('month');
  }

  protected selectPeriod(value: PulsePeriod): void {
    if (value === this.period()) return;
    this.period.set(value);
    this.loadDashboard(value);
  }

  protected retry(): void {
    this.loadDashboard(this.period());
  }

  protected logout(): void {
    this.session.logout();
    void this.router.navigateByUrl('/login');
  }

  private loadDashboard(period: PulsePeriod): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getDashboard(period)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (dashboard) => this.dashboard.set(dashboard),
        error: () => this.error.set('We could not load your financial overview.'),
      });
  }
}
