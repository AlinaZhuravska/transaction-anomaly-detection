import { Component, computed, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import {
  CompanyAnomalyReviewDto,
  MlHealthDto,
  MlPredictionFactorDto,
  MlPredictionRequestDto,
  MlPredictionResponseDto,
} from './company-anomaly.models';
import { CompanyAnomalyService } from './company-anomaly.service';

interface DetectorResult {
  readonly label: string;
  readonly score: number;
}

@Component({
  selector: 'app-company-model-data',
  styleUrl: './company-model-data.scss',
  templateUrl: './company-model-data.html',
})
export class CompanyModelData {
  private readonly api = inject(CompanyAnomalyService);
  private readonly destroyRef = inject(DestroyRef);
  private lastTransactionId = '';

  readonly review = input.required<CompanyAnomalyReviewDto>();
  readonly backToAlert = output<void>();

  protected readonly health = signal<MlHealthDto | null>(null);
  protected readonly prediction = signal<MlPredictionResponseDto | null>(null);
  protected readonly request = signal<MlPredictionRequestDto | null>(null);
  protected readonly healthLoading = signal(false);
  protected readonly predictionLoading = signal(false);
  protected readonly healthError = signal<string | null>(null);
  protected readonly predictionError = signal<string | null>(null);

  protected readonly detectors = computed<readonly DetectorResult[]>(() => [
    { label: 'Isolation Forest', score: this.review().scores.isolationForest },
    { label: 'Local Outlier Factor', score: this.review().scores.localOutlierFactor },
    { label: 'PCA reconstruction', score: this.review().scores.pcaReconstruction },
  ]);
  protected readonly requestJson = computed(() => JSON.stringify(this.request(), null, 2));
  protected readonly responseJson = computed(() => JSON.stringify(this.prediction(), null, 2));

  constructor() {
    effect(() => {
      const transactionId = this.review().alert.transactionId;
      if (transactionId === this.lastTransactionId) return;
      this.lastTransactionId = transactionId;
      this.refresh();
    });
  }

  protected refresh(): void {
    const request = this.createRequest(this.review());
    this.request.set(request);
    this.checkHealth();
    this.runPrediction(request);
  }

  protected checkHealth(): void {
    this.healthLoading.set(true);
    this.healthError.set(null);
    this.api.getMlHealth()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.healthLoading.set(false)),
      )
      .subscribe({
        next: (health) => this.health.set(health),
        error: () => {
          this.health.set(null);
          this.healthError.set('ML health check failed. Start the Python backend on port 8000.');
        },
      });
  }

  protected runPrediction(request = this.request()): void {
    if (!request) return;
    this.predictionLoading.set(true);
    this.predictionError.set(null);
    this.api.predictTransaction(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.predictionLoading.set(false)),
      )
      .subscribe({
        next: (prediction) => this.prediction.set(prediction),
        error: () => {
          this.prediction.set(null);
          this.predictionError.set('The ML prediction could not be completed. Check the /predict service on port 8000.');
        },
      });
  }

  protected scorePercent(score: number): number {
    return Math.min(100, Math.max(0, score <= 1 ? score * 100 : score));
  }

  protected formatScore(score: number): string {
    return `${this.scorePercent(score).toFixed(1)} / 100`;
  }

  protected factorIcon(factor: MlPredictionFactorDto): string {
    if (factor.type === 'amount') return '↗';
    if (factor.type === 'merchant') return '▦';
    if (factor.type === 'location') return '⌖';
    return '◷';
  }

  protected formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('en-CH', {
      dateStyle: 'medium',
      timeStyle: value.includes('T') ? 'short' : undefined,
    }).format(date);
  }

  private createRequest(review: CompanyAnomalyReviewDto): MlPredictionRequestDto {
    const nearbyAmounts = review.transactions
      .map((transaction) => this.parseMinorAmount(transaction.baseAmount))
      .filter((amount) => amount > 0);
    const typicalAmountMinor = nearbyAmounts.length
      ? Math.round(nearbyAmounts.reduce((total, amount) => total + amount, 0) / nearbyAmounts.length)
      : null;
    const parsedDate = new Date(review.alert.date);

    return {
      transactionId: review.alert.transactionId,
      accountId: review.dataset.account || 'Account3',
      amountMinor: this.parseMinorAmount(review.alert.baseAmount || review.alert.amount),
      currency: 'CHF',
      merchantName: review.alert.merchant,
      category: 'Business expense',
      bookedAt: Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString(),
      location: {
        city: null,
        countryCode: null,
        channel: 'online',
      },
      context: {
        typicalAmountMinor,
        previousRecurringAmountMinor: null,
        verifiedMerchantCount: review.evidence.matchingTransactions,
        locationDistanceKm: null,
        usualLocationRadiusKm: null,
      },
    };
  }

  private parseMinorAmount(value: string): number {
    let normalized = value.replace(/[^\d,.'’\-]/g, '').replace(/[’']/g, '');
    if (normalized.includes('.') && normalized.includes(',')) normalized = normalized.replace(/,/g, '');
    else if (normalized.includes(',')) normalized = normalized.replace(',', '.');
    const amount = Number(normalized);
    return Number.isFinite(amount) ? Math.max(0, Math.round(Math.abs(amount) * 100)) : 0;
  }
}
