import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisFactor, findAttentionTransaction } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-activity-detail',
  styleUrl: './activity-detail.scss',
  templateUrl: './activity-detail.html',
})
export class ActivityDetail {
  private readonly route = inject(ActivatedRoute);
  protected readonly transaction = findAttentionTransaction(this.route.snapshot.paramMap.get('transactionId'));
  protected readonly expandedFactor = signal<AnalysisFactor['id'] | null>(
    this.transaction.factors.find((factor) => factor.tone === 'risk')?.id ?? null,
  );

  protected toggleFactor(id: AnalysisFactor['id']): void {
    this.expandedFactor.update((current) => current === id ? null : id);
  }
}
