import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { DailyActivitySummaryDto, DashboardDto } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { formatLongDate, formatMoney, toAttentionTransaction } from '../transactions';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-activity-summary',
  styleUrl: './activity-summary.scss',
  templateUrl: './activity-summary.html',
})
export class ActivitySummary {
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly summary = signal<DailyActivitySummaryDto | null>(null);
  protected readonly dashboard = signal<DashboardDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly attentionTransactions = computed(() => {
    const dashboard = this.dashboard();
    const highlightedIds = new Set(this.summary()?.highlightedTransactionIds ?? []);
    return dashboard?.attentionTransactions
      .filter((transaction) => highlightedIds.has(transaction.id))
      .map(toAttentionTransaction) ?? [];
  });
  protected readonly formatMoney = formatMoney;
  protected readonly formatLongDate = formatLongDate;

  constructor() {
    this.loadSummary();
  }

  protected retry(): void {
    this.loadSummary();
  }

  private loadSummary(): void {
    this.loading.set(true);
    this.error.set(null);
    const date = new Date().toISOString().slice(0, 10);
    forkJoin({
      summary: this.api.getDailyActivitySummary(date),
      dashboard: this.api.getDashboard('month'),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ summary, dashboard }) => {
          this.summary.set(summary);
          this.dashboard.set(dashboard);
        },
        error: () => this.error.set('We could not load your personalized activity summary.'),
      });
  }
}
