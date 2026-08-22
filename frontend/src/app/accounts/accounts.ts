import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface AccountTransaction {
  readonly merchant: string;
  readonly category: string;
  readonly date: string;
  readonly amount: string;
  readonly incoming?: boolean;
  readonly icon: string;
}

interface BankAccount {
  readonly id: 'everyday' | 'savings' | 'travel';
  readonly name: string;
  readonly type: string;
  readonly number: string;
  readonly balance: string;
  readonly available: string;
  readonly detail: string;
  readonly tone: 'violet' | 'blue' | 'green';
  readonly transactions: readonly AccountTransaction[];
}

@Component({
  imports: [RouterLink],
  selector: 'app-accounts',
  styleUrl: './accounts.scss',
  templateUrl: './accounts.html',
})
export class Accounts {
  protected readonly selectedAccountId = signal<BankAccount['id']>('everyday');

  protected readonly accounts: readonly BankAccount[] = [
    {
      id: 'everyday', name: 'Everyday account', type: 'Personal account', number: 'CH93 ···· 4821', balance: 'CHF 5,920.50', available: 'CHF 5,920.50', detail: 'Main spending account', tone: 'violet',
      transactions: [
        { merchant: 'Apple Store', category: 'Electronics', date: 'Today, 14:32', amount: '− CHF 1,480.00', icon: 'A' },
        { merchant: 'Uber', category: 'Transport', date: 'Today, 11:05', amount: '− CHF 58.40', icon: 'U' },
        { merchant: 'Salary', category: 'Income', date: 'Today, 08:00', amount: '+ CHF 6,850.00', incoming: true, icon: '↓' },
        { merchant: 'Spotify', category: 'Subscriptions', date: 'Yesterday, 08:15', amount: '− CHF 9.90', icon: 'S' },
      ],
    },
    {
      id: 'savings', name: 'Savings goal', type: 'Savings account', number: 'CH62 ···· 1904', balance: 'CHF 2,150.00', available: 'CHF 2,150.00', detail: '1.25% interest per year', tone: 'green',
      transactions: [
        { merchant: 'Monthly transfer', category: 'From Everyday account', date: '18 Aug, 09:00', amount: '+ CHF 350.00', incoming: true, icon: '↓' },
        { merchant: 'Interest payment', category: 'Account interest', date: '31 Jul, 23:59', amount: '+ CHF 2.18', incoming: true, icon: '%' },
        { merchant: 'Monthly transfer', category: 'From Everyday account', date: '18 Jul, 09:00', amount: '+ CHF 350.00', incoming: true, icon: '↓' },
      ],
    },
    {
      id: 'travel', name: 'Travel wallet', type: 'Multi-currency account', number: 'CH28 ···· 7740', balance: 'CHF 350.00', available: 'CHF 350.00', detail: 'CHF and EUR enabled', tone: 'blue',
      transactions: [
        { merchant: 'SBB Mobile', category: 'Transport', date: '19 Aug, 17:24', amount: '− CHF 42.00', icon: 'T' },
        { merchant: 'Account top up', category: 'From Everyday account', date: '15 Aug, 10:12', amount: '+ CHF 250.00', incoming: true, icon: '↓' },
        { merchant: 'Hotel Alpenblick', category: 'Travel', date: '12 Aug, 19:41', amount: '− CHF 184.00', icon: 'H' },
      ],
    },
  ];

  protected readonly selectedAccount = computed(() =>
    this.accounts.find((account) => account.id === this.selectedAccountId()) ?? this.accounts[0],
  );

  protected selectAccount(id: BankAccount['id']): void {
    this.selectedAccountId.set(id);
  }
}
