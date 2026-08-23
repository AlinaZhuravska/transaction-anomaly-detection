import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { CompanyAnomalyReviewDto, CompanyView, ReviewStatus } from './company-anomaly.models';
import { CompanyAnomalyService } from './company-anomaly.service';
import { CompanyAlertWindow } from './company-alert-window';
import { CompanyMonthlyAnomalies } from './company-monthly-anomalies';
import { CompanyModelData } from './company-model-data';
import { LogoutButton } from '../core/auth/logout-button';

@Component({
  imports: [CompanyAlertWindow, CompanyModelData, CompanyMonthlyAnomalies, LogoutButton],
  selector: 'app-company-dashboard',
  styleUrl: './company-dashboard.scss',
  templateUrl: './company-dashboard.html',
})
export class CompanyDashboard {
  private readonly api = inject(CompanyAnomalyService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly review = signal<CompanyAnomalyReviewDto | null>(null);
  protected readonly view = signal<CompanyView>('overview');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly uploadState = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  protected readonly steps: readonly { readonly id: CompanyView; readonly label: string }[] = [
    { id: 'overview', label: 'Alert' },
    { id: 'accounts', label: 'Account' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'anomaly', label: 'Evidence' },
    { id: 'model', label: 'Model data' },
  ];
  protected readonly currentStep = computed(() =>
    ['overview', 'accounts', 'transactions', 'anomaly', 'model'].indexOf(this.view()),
  );
  protected readonly selectedTransaction = computed(() => this.review()?.transactions[0] ?? null);

  constructor() {
    this.loadReview();
  }

  protected navigate(view: CompanyView): void {
    this.view.set(view);
    globalThis.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  protected retry(): void {
    this.loadReview();
  }

  protected uploadCsv(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploadState.set('loading');
    this.api.analyzeCsv(file)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => { input.value = ''; }),
      )
      .subscribe({
        next: (review) => {
          this.review.set(review);
          this.uploadState.set('loaded');
        },
        error: () => this.uploadState.set('error'),
      });
  }

  protected statusLabel(status: ReviewStatus): string {
    if (status === 'anomaly') return 'Anomaly detected';
    if (status === 'settled') return 'Settled';
    return 'Reference data';
  }

  protected scoreWidth(score: number): number {
    return Math.min(100, Math.max(0, score * 100));
  }

  protected rankHeight(score: number): number {
    return Math.max(10, score * 82);
  }

  private loadReview(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getDefaultReview()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (review) => this.review.set(review),
        error: () => this.error.set('The company analysis service is unavailable. Start backend-company on port 8001 and try again.'),
      });
  }
}
