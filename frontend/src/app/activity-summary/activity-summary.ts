import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ATTENTION_TRANSACTIONS } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-activity-summary',
  styleUrl: './activity-summary.scss',
  templateUrl: './activity-summary.html',
})
export class ActivitySummary {
  protected readonly attentionTransactions = ATTENTION_TRANSACTIONS;
}
