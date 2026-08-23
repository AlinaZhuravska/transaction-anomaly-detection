import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { LogoutButton } from '../core/auth/logout-button';
import {
  DashboardResponse,
  DecisionCard,
  ForecastPoint,
  RadarChart,
  ScenarioResponse,
} from './financial-radar.models';
import { FinancialRadarService } from './financial-radar.service';

interface ScenarioOption {
  readonly label: string;
  readonly days: number | null;
}

@Component({
  imports: [RouterLink, LogoutButton],
  selector: 'app-financial-radar',
  styleUrl: './financial-radar.scss',
  templateUrl: './financial-radar.html',
})
export class FinancialRadar {
  private readonly api = inject(FinancialRadarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly dashboard = signal<DashboardResponse | null>(null);
  protected readonly scenario = signal<ScenarioResponse | null>(null);
  protected readonly selectedCard = signal<DecisionCard | null>(null);
  protected readonly selectedDelay = signal<number | null>(null);
  protected readonly balanceInput = signal('');
  protected readonly loading = signal(true);
  protected readonly scenarioLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly scenarioOptions: readonly ScenarioOption[] = [
    { label: 'Base forecast', days: null },
    { label: 'In 7 days', days: 7 },
    { label: 'In 14 days', days: 14 },
    { label: 'In 21 days', days: 21 },
  ];

  protected readonly incomeEvent = computed(() => {
    const events = this.dashboard()?.forecast_events ?? [];
    return [...events]
      .filter((event) => event.direction === 'income' && event.amount > 0)
      .sort((left, right) => right.amount - left.amount)[0] ?? null;
  });

  protected readonly visibleForecast = computed<readonly ForecastPoint[]>(() =>
    this.scenario()?.scenario_forecast ?? this.dashboard()?.forecast ?? [],
  );

  protected readonly shortfallDate = computed(() => {
    const dashboard = this.dashboard();
    if (!dashboard) return null;
    return this.visibleForecast().find((point) => point.p10 < dashboard.liquidity_buffer)?.date ?? null;
  });

  protected readonly balanceAlreadyBelow = computed(() => {
    const dashboard = this.dashboard();
    return dashboard !== null && dashboard.available_balance < dashboard.liquidity_buffer;
  });

  protected readonly scenarioMessage = computed(() => {
    const scenario = this.scenario();
    if (scenario) return scenario.summary;
    const shortfall = this.shortfallDate();
    return shortfall
      ? `In the base forecast, the liquidity buffer is crossed on ${this.formatDate(shortfall)}.`
      : 'The liquidity buffer remains protected throughout the base forecast.';
  });

  protected readonly chart = computed<RadarChart | null>(() => {
    const points = this.visibleForecast();
    const dashboard = this.dashboard();
    if (!dashboard || points.length === 0) return null;

    const baseline = this.scenario()?.original_forecast ?? [];
    const values = points.flatMap((point) => [point.p10, point.p50, point.p90]);
    values.push(dashboard.liquidity_buffer);
    values.push(...baseline.map((point) => point.p50));

    const rawMinimum = Math.min(...values);
    const rawMaximum = Math.max(...values);
    const padding = Math.max((rawMaximum - rawMinimum) * 0.12, 1);
    const minimum = rawMinimum - padding;
    const maximum = rawMaximum + padding;
    const x = (index: number, count: number) => 24 + (index / Math.max(count - 1, 1)) * 852;
    const y = (value: number) => 18 + ((maximum - value) / (maximum - minimum)) * 184;
    const coordinates = (series: readonly number[]) =>
      series.map((value, index) => `${x(index, series.length).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
    const upper = points.map((point) => point.p90);
    const lower = points.map((point) => point.p10);
    const range = [
      ...upper.map((value, index) => `${x(index, upper.length).toFixed(1)},${y(value).toFixed(1)}`),
      ...lower.map((value, index) => `${x(lower.length - index - 1, lower.length).toFixed(1)},${y(lower[lower.length - index - 1]).toFixed(1)}`),
    ].join(' ');

    return {
      range,
      median: coordinates(points.map((point) => point.p50)),
      baseline: coordinates(baseline.map((point) => point.p50)),
      bufferY: y(dashboard.liquidity_buffer),
      firstDate: points[0].date,
      middleDate: points[Math.floor(points.length / 2)].date,
      lastDate: points[points.length - 1].date,
      maximum,
      minimum,
    };
  });

  constructor() {
    this.loadDashboard();
  }

  protected loadDashboard(currentBalance?: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.loadAnalysis(currentBalance)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (dashboard) => {
          this.dashboard.set(dashboard);
          this.scenario.set(null);
          this.selectedDelay.set(null);
        },
        error: () => this.error.set('The Financial Decision Radar API is unavailable. Start the Python backend on port 8000 and try again.'),
      });
  }

  protected updateBalance(event: Event): void {
    this.balanceInput.set((event.target as HTMLInputElement).value);
  }

  protected applyBalance(): void {
    const normalized = this.balanceInput().replace(/[’'\s]/g, '').replace(',', '.');
    const balance = Number(normalized);
    if (!Number.isFinite(balance)) {
      this.error.set('Enter a valid current balance.');
      return;
    }
    this.loadDashboard(balance);
  }

  protected selectScenario(days: number | null): void {
    this.selectedDelay.set(days);
    this.error.set(null);
    if (days === null) {
      this.scenario.set(null);
      return;
    }

    const dashboard = this.dashboard();
    const income = this.incomeEvent();
    if (!dashboard || !income) {
      this.error.set('No recurring income was found for this scenario.');
      return;
    }

    this.scenarioLoading.set(true);
    this.api.runScenario({
      as_of_date: dashboard.as_of_date,
      horizon_days: 90,
      account_scope: dashboard.account_scope,
      current_balance: dashboard.available_balance,
      liquidity_buffer: dashboard.liquidity_buffer,
      income_counterparty: income.counterparty,
      payment_delay_days: days,
      payment_amount: income.amount,
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.scenarioLoading.set(false)),
      )
      .subscribe({
        next: (scenario) => this.scenario.set(scenario),
        error: () => this.error.set('The scenario could not be calculated.'),
      });
  }

  protected openCard(card: DecisionCard): void {
    this.selectedCard.set(card);
  }

  protected closeCard(): void {
    this.selectedCard.set(null);
  }

  protected formatMoney(value: number): string {
    return new Intl.NumberFormat('de-CH', {
      style: 'currency',
      currency: 'CHF',
      maximumFractionDigits: 0,
    }).format(value);
  }

  protected formatDate(value: string | null): string {
    if (!value) return 'No shortfall';
    const date = new Date(`${value}T00:00:00`);
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  }

  protected formatShortDate(value: string): string {
    const date = new Date(`${value}T00:00:00`);
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(date);
  }

  protected decisionIcon(card: DecisionCard): string {
    if (card.event_type === 'expense_increase') return '↗';
    if (card.event_type === 'liquidity_risk') return '◇';
    return '!';
  }
}
