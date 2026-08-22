import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type SubscriptionFilter = 'all' | 'changed' | 'upcoming';

interface Subscription {
  readonly id: string;
  readonly name: string;
  readonly plan: string;
  readonly amount: string;
  readonly renewal: string;
  readonly icon: string;
  readonly tone: 'violet' | 'blue' | 'rose' | 'neutral';
  readonly status: 'changed' | 'upcoming' | 'active';
}

@Component({
  imports: [RouterLink],
  selector: 'app-subscriptions',
  styleUrl: './subscriptions.scss',
  templateUrl: './subscriptions.html',
})
export class Subscriptions {
  protected readonly activeFilter = signal<SubscriptionFilter>('all');
  protected readonly expandedSubscription = signal<string | null>('spotify');

  private readonly subscriptions: readonly Subscription[] = [
    { id: 'spotify', name: 'Spotify', plan: 'Individual plan', amount: 'CHF 9.90', renewal: 'Renews 20 Sep', icon: 'S', tone: 'violet', status: 'changed' },
    { id: 'netflix', name: 'Netflix', plan: 'Standard plan', amount: 'CHF 18.90', renewal: 'Renews 28 Aug', icon: 'N', tone: 'rose', status: 'upcoming' },
    { id: 'adobe', name: 'Adobe Creative Cloud', plan: 'Photography plan', amount: 'CHF 20.00', renewal: 'Renews 04 Sep', icon: 'A', tone: 'neutral', status: 'active' },
    { id: 'icloud', name: 'iCloud+', plan: '200 GB storage', amount: 'CHF 2.90', renewal: 'Renews 12 Sep', icon: '☁', tone: 'blue', status: 'active' },
  ];

  protected readonly visibleSubscriptions = computed(() => {
    const filter = this.activeFilter();
    return filter === 'all'
      ? this.subscriptions
      : this.subscriptions.filter((subscription) => subscription.status === filter);
  });

  protected setFilter(filter: SubscriptionFilter): void {
    this.activeFilter.set(filter);
  }

  protected toggleSubscription(id: string): void {
    this.expandedSubscription.update((current) => current === id ? null : id);
  }
}
