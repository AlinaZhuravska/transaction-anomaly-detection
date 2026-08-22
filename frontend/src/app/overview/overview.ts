import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DashboardDto, PulsePeriod } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { formatMoney, toAttentionTransaction } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-overview',
  styleUrl: './overview.scss',
  templateUrl: './overview.html',
})
export class Overview {
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly dashboard = signal<DashboardDto | null>(null);
  protected readonly period = signal<PulsePeriod>('month');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly attentionItems = computed(() =>
    this.dashboard()?.attentionTransactions.map(toAttentionTransaction) ?? [],
  );
  protected readonly formatMoney = formatMoney;

  constructor() {
    this.loadDashboard('month');
  }

  protected selectPeriod(value: string): void {
    if (value !== 'month' && value !== '30d' && value !== '90d') return;
    this.period.set(value);
    this.loadDashboard(value);
  }

  protected retry(): void {
    this.loadDashboard(this.period());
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
