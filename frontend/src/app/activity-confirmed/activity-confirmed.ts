import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { DashboardDto, TransactionDetailDto } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { toAttentionTransaction } from '../transactions';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-activity-confirmed',
  styleUrl: './activity-confirmed.scss',
  templateUrl: './activity-confirmed.html',
})
export class ActivityConfirmed {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transactionDto = signal<TransactionDetailDto | null>(null);

  protected readonly dashboard = signal<DashboardDto | null>(null);
  protected readonly transaction = computed(() => {
    const transaction = this.transactionDto();
    return transaction ? toAttentionTransaction(transaction) : null;
  });
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    const transactionId = this.route.snapshot.queryParamMap.get('transaction');
    if (!transactionId) {
      this.loading.set(false);
      this.error.set('No confirmed transaction was selected.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      transaction: this.api.getTransaction(transactionId),
      dashboard: this.api.getDashboard('month'),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ transaction, dashboard }) => {
          this.transactionDto.set(transaction);
          this.dashboard.set(dashboard);
        },
        error: () => this.error.set('We could not load the confirmation details.'),
      });
  }
}
