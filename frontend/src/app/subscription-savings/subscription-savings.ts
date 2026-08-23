import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin, of, switchMap, throwError } from 'rxjs';
import {
  SavingsOptionDto,
  SubscriptionDto,
  SubscriptionRecommendationDto,
  SubscriptionSummaryDto,
} from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { formatDate, formatMoney } from '../transactions';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-subscription-savings',
  styleUrl: './subscription-savings.scss',
  templateUrl: './subscription-savings.html',
})
export class SubscriptionSavings {
  private readonly api = inject(BankingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly summary = signal<SubscriptionSummaryDto | null>(null);
  protected readonly subscription = signal<SubscriptionDto | null>(null);
  protected readonly recommendation = signal<SubscriptionRecommendationDto | null>(null);
  protected readonly selectedOptionId = signal<SavingsOptionDto['type']>('cancel');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly options = computed(() => this.recommendation()?.options ?? []);
  protected readonly selectedOption = computed(() =>
    this.options().find((option) => option.type === this.selectedOptionId())
      ?? this.options()[0]
      ?? null,
  );
  protected readonly recommendedOption = computed(() =>
    this.options().find(({ type }) => type === 'cancel') ?? this.options()[0] ?? null,
  );
  protected readonly formatMoney = formatMoney;
  protected readonly formatDate = formatDate;

  constructor() {
    this.load();
  }

  protected selectOption(id: SavingsOptionDto['type']): void {
    this.selectedOptionId.set(id);
  }

  protected retry(): void {
    this.load();
  }

  protected optionDescription(option: SavingsOptionDto): string {
    if (option.type === 'cancel') return 'Largest saving after the detected price change';
    if (option.type === 'pause') return 'Temporarily avoid this recurring payment';
    return 'Keep the recurring payment unchanged';
  }

  protected cancellationDate(subscription: SubscriptionDto): string {
    const date = new Date(subscription.nextRenewalAt);
    date.setDate(date.getDate() - 1);
    return formatDate(date.toISOString());
  }

  protected savingPercentage(option: SavingsOptionDto, summary: SubscriptionSummaryDto): number {
    if (summary.monthlyTotal.valueMinor === 0) return 0;
    return Math.round(option.monthlySaving.valueMinor / summary.monthlyTotal.valueMinor * 100);
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getSubscriptions()
      .pipe(
        switchMap((summary) => {
          const requestedId = this.route.snapshot.queryParamMap.get('subscription');
          const subscription = summary.subscriptions.find(({ id }) => id === requestedId)
            ?? summary.subscriptions.find(({ status }) => status === 'changed')
            ?? summary.subscriptions[0];
          if (!subscription) return throwError(() => new Error('No recurring payment found'));
          return forkJoin({
            summary: of(summary),
            subscription: of(subscription),
            recommendation: this.api.getSubscriptionRecommendation(subscription.id),
          });
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ summary, subscription, recommendation }) => {
          this.summary.set(summary);
          this.subscription.set(subscription);
          this.recommendation.set(recommendation);
          this.selectedOptionId.set(recommendation.options[0]?.type ?? 'keep');
        },
        error: () => this.error.set('We could not generate your transaction-based recommendation.'),
      });
  }
}
