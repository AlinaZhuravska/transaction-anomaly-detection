import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MoneyDto, SubscriptionDto, SubscriptionSummaryDto } from '../core/api/banking-api.models';
import { BankingApiService } from '../core/api/banking-api.service';
import { LogoutButton } from '../core/auth/logout-button';
import { formatDate, formatMoney } from '../transactions';

type SubscriptionFilter = 'all' | 'changed' | 'upcoming';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-subscriptions',
  styleUrl: './subscriptions.scss',
  templateUrl: './subscriptions.html',
})
export class Subscriptions {
  private readonly api = inject(BankingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly summary = signal<SubscriptionSummaryDto | null>(null);
  protected readonly activeFilter = signal<SubscriptionFilter>('all');
  protected readonly expandedSubscription = signal<string | null>(
    this.route.snapshot.queryParamMap.get('subscription'),
  );
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly visibleSubscriptions = computed(() => {
    const subscriptions = this.summary()?.subscriptions ?? [];
    const filter = this.activeFilter();
    return filter === 'all'
      ? subscriptions
      : subscriptions.filter((subscription) => subscription.status === filter);
  });
  protected readonly changedSubscription = computed(() =>
    this.summary()?.subscriptions.find(({ status }) => status === 'changed') ?? null,
  );
  protected readonly nextRenewal = computed(() => {
    const summary = this.summary();
    return summary?.subscriptions.find(({ id }) => id === summary.nextRenewalSubscriptionId) ?? null;
  });
  protected readonly formatMoney = formatMoney;
  protected readonly formatDate = formatDate;

  constructor() {
    this.load();
  }

  protected setFilter(filter: SubscriptionFilter): void {
    this.activeFilter.set(filter);
  }

  protected toggleSubscription(id: string): void {
    this.expandedSubscription.update((current) => current === id ? null : id);
  }

  protected retry(): void {
    this.load();
  }

  protected icon(subscription: SubscriptionDto): string {
    return subscription.merchantName.charAt(0).toUpperCase();
  }

  protected tone(subscription: SubscriptionDto): 'violet' | 'blue' | 'rose' | 'neutral' {
    const tones: readonly ('violet' | 'blue' | 'rose' | 'neutral')[] = [
      'violet', 'rose', 'neutral', 'blue',
    ];
    const index = this.summary()?.subscriptions.findIndex(({ id }) => id === subscription.id) ?? 0;
    return tones[Math.max(index, 0) % tones.length];
  }

  protected priceDifference(subscription: SubscriptionDto): MoneyDto {
    return {
      currency: subscription.currentAmount.currency,
      valueMinor: subscription.currentAmount.valueMinor - (subscription.previousAmount?.valueMinor ?? 0),
    };
  }

  protected yearlyDifference(subscription: SubscriptionDto): MoneyDto {
    const difference = this.priceDifference(subscription);
    return { ...difference, valueMinor: difference.valueMinor * 12 };
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getSubscriptions()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (summary) => {
          this.summary.set(summary);
          if (!this.expandedSubscription()) {
            this.expandedSubscription.set(this.changedSubscription()?.id ?? null);
          }
        },
        error: () => this.error.set('We could not load your recurring payments.'),
      });
  }
}
