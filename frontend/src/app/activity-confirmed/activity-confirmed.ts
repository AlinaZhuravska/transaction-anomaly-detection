import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { findAttentionTransaction } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-activity-confirmed',
  styleUrl: './activity-confirmed.scss',
  templateUrl: './activity-confirmed.html',
})
export class ActivityConfirmed {
  private readonly route = inject(ActivatedRoute);
  protected readonly transaction = findAttentionTransaction(this.route.snapshot.queryParamMap.get('transaction'));
}
