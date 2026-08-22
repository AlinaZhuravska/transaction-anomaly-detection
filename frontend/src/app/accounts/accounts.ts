import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  AccountDto,
  CashFlowDto,
  MoneyDto,
  TransactionListItemDto,
} from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import {
  formatDay,
  formatMoney,
  formatSignedMoney,
  formatTime,
} from '../transactions';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-accounts',
  styleUrl: './accounts.scss',
  templateUrl: './accounts.html',
})
export class Accounts {
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly cashFlowPeriod = new Date().toISOString().slice(0, 7);

  protected readonly accounts = signal<readonly AccountDto[]>([]);
  protected readonly selectedAccountId = signal<string | null>(null);
  protected readonly transactions = signal<readonly TransactionListItemDto[]>([]);
  protected readonly cashFlow = signal<CashFlowDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly accountLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedAccount = computed(() =>
    this.accounts().find((account) => account.id === this.selectedAccountId()) ?? null,
  );
  protected readonly totalBalance = computed<MoneyDto | null>(() => {
    const accounts = this.accounts();
    if (accounts.length === 0) return null;
    return {
      currency: accounts[0].primaryCurrency,
      valueMinor: accounts.reduce((total, account) => total + account.currentBalance.valueMinor, 0),
    };
  });
  protected readonly formatMoney = formatMoney;
  protected readonly formatSignedMoney = formatSignedMoney;

  constructor() {
    this.loadAccounts();
  }

  protected selectAccount(id: string): void {
    if (id === this.selectedAccountId()) return;
    this.selectedAccountId.set(id);
    this.loadAccountData(id);
  }

  protected retry(): void {
    this.loadAccounts();
  }

  protected accountTone(account: AccountDto): 'violet' | 'blue' | 'green' {
    if (account.type === 'savings') return 'green';
    if (account.type === 'multi_currency') return 'blue';
    return 'violet';
  }

  protected accountType(account: AccountDto): string {
    if (account.type === 'savings') return 'Savings account';
    if (account.type === 'multi_currency') return 'Multi-currency account';
    return 'Personal account';
  }

  protected transactionDate(transaction: TransactionListItemDto): string {
    return `${formatDay(transaction.bookedAt)}, ${formatTime(transaction.bookedAt)}`;
  }

  protected transactionIcon(transaction: TransactionListItemDto): string {
    if (transaction.direction === 'credit') return '↓';
    if (transaction.iconKey === 'travel') return 'T';
    return transaction.merchantName.charAt(0).toUpperCase();
  }

  protected monthLabel(period: string): string {
    return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
      .format(new Date(`${period}-01T00:00:00`));
  }

  protected downloadStatement(): void {
    const account = this.selectedAccount();
    if (!account) return;
    this.document.location.href = this.api.getStatementDownloadUrl(account.id, this.cashFlowPeriod);
  }

  private loadAccounts(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getAccounts()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (accounts) => {
          this.accounts.set(accounts);
          const selectedId = accounts.some(({ id }) => id === this.selectedAccountId())
            ? this.selectedAccountId()
            : accounts[0]?.id ?? null;
          this.selectedAccountId.set(selectedId);
          if (selectedId) this.loadAccountData(selectedId);
        },
        error: () => this.error.set('We could not load your accounts.'),
      });
  }

  private loadAccountData(accountId: string): void {
    this.accountLoading.set(true);
    this.error.set(null);
    forkJoin({
      transactions: this.api.getAccountTransactions(accountId),
      cashFlow: this.api.getAccountCashFlow(accountId, this.cashFlowPeriod),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.accountLoading.set(false)),
      )
      .subscribe({
        next: ({ transactions, cashFlow }) => {
          if (this.selectedAccountId() !== accountId) return;
          this.transactions.set(transactions);
          this.cashFlow.set(cashFlow);
        },
        error: () => this.error.set('We could not load this account’s recent activity.'),
      });
  }
}
