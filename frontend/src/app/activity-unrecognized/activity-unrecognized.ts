import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AccountDto, TransactionDetailDto } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { toAttentionTransaction } from '../transactions';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-activity-unrecognized',
  styleUrl: './activity-unrecognized.scss',
  templateUrl: './activity-unrecognized.html',
})
export class ActivityUnrecognized {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transactionDto = signal<TransactionDetailDto | null>(null);

  protected readonly accounts = signal<readonly AccountDto[]>([]);
  protected readonly transaction = computed(() => {
    const transaction = this.transactionDto();
    return transaction ? toAttentionTransaction(transaction) : null;
  });
  protected readonly cardEnding = computed(() => {
    const transaction = this.transactionDto();
    const account = this.accounts().find(({ id }) => id === transaction?.accountId);
    return account?.maskedIban.match(/(\d{4})$/)?.[1] ?? '••••';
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
      this.error.set('No unrecognized transaction was selected.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      transaction: this.api.getTransaction(transactionId),
      accounts: this.api.getAccounts(),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ transaction, accounts }) => {
          this.transactionDto.set(transaction);
          this.accounts.set(accounts);
        },
        error: () => this.error.set('We could not load the account protection details.'),
      });
  }
}
