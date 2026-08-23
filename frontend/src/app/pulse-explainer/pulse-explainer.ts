import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DashboardDto } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { formatTime } from '../transactions';

interface ExplanationItem {
  readonly id: 'amount' | 'merchant' | 'location' | 'time';
  readonly title: string;
  readonly description: string;
}

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-pulse-explainer',
  styleUrl: './pulse-explainer.scss',
  templateUrl: './pulse-explainer.html',
})
export class PulseExplainer {
  private readonly api = inject(BankingApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly dashboard = signal<DashboardDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly openQuestion = signal<string | null>('score');
  protected readonly formatTime = formatTime;

  protected readonly signals: readonly ExplanationItem[] = [
    { id: 'amount', title: 'Amount', description: 'How the value compares with your usual purchases in the same category.' },
    { id: 'merchant', title: 'Merchant', description: 'Whether you have paid this business before and how often you shop there.' },
    { id: 'location', title: 'Location', description: 'Whether the payment location fits your usual account activity.' },
    { id: 'time', title: 'Time', description: 'Whether the day and time are typical for this kind of transaction.' },
  ];

  constructor() {
    this.load();
  }

  protected toggleQuestion(id: string): void {
    this.openQuestion.update((current) => current === id ? null : id);
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getDashboard('month')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (dashboard) => this.dashboard.set(dashboard),
        error: () => this.error.set('We could not load your current Financial Pulse.'),
      });
  }
}
