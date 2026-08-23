import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { AnalysisFactor, toAttentionTransaction } from '../transactions';
import { TransactionDetailDto } from '../core/api/banking-api.models';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-activity-detail',
  styleUrl: './activity-detail.scss',
  templateUrl: './activity-detail.html',
})
export class ActivityDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transactionDto = signal<TransactionDetailDto | null>(null);

  protected readonly transaction = computed(() => {
    const transaction = this.transactionDto();
    return transaction ? toAttentionTransaction(transaction) : null;
  });
  protected readonly expandedFactor = signal<AnalysisFactor['id'] | null>(null);
  protected readonly loading = signal(true);
  protected readonly decisionPending = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.loadTransaction();
  }

  protected toggleFactor(id: AnalysisFactor['id']): void {
    this.expandedFactor.update((current) => current === id ? null : id);
  }

  protected submitDecision(decision: 'recognized' | 'unrecognized'): void {
    const transaction = this.transaction();
    if (!transaction || this.decisionPending()) return;
    this.decisionPending.set(true);
    this.error.set(null);
    this.api.submitTransactionDecision(transaction.id, { decision })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.decisionPending.set(false)),
      )
      .subscribe({
        next: () => {
          const destination = decision === 'recognized'
            ? '/activity/confirmed'
            : '/activity/unrecognized';
          void this.router.navigate([destination], {
            queryParams: { transaction: transaction.id },
          });
        },
        error: () => this.error.set('We could not record your decision. Please try again.'),
      });
  }

  protected retry(): void {
    this.loadTransaction();
  }

  private loadTransaction(): void {
    const transactionId = this.route.snapshot.paramMap.get('transactionId');
    if (!transactionId) {
      this.loading.set(false);
      this.error.set('No transaction was selected.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.api.getTransaction(transactionId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (transaction) => {
          this.transactionDto.set(transaction);
          this.expandedFactor.set(
            transaction.anomaly.factors.find((factor) => factor.unusual)?.type ?? null,
          );
        },
        error: () => this.error.set('We could not load this transaction.'),
      });
  }
}
