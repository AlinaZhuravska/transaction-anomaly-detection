import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { findAttentionTransaction } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-activity-unrecognized',
  styleUrl: './activity-unrecognized.scss',
  templateUrl: './activity-unrecognized.html',
})
export class ActivityUnrecognized {
  private readonly route = inject(ActivatedRoute);
  protected readonly transaction = findAttentionTransaction(this.route.snapshot.queryParamMap.get('transaction'));
}
