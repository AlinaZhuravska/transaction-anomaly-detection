import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ATTENTION_TRANSACTIONS } from '../transactions';

@Component({
  imports: [RouterLink],
  selector: 'app-overview',
  styleUrl: './overview.scss',
  templateUrl: './overview.html',
})
export class Overview {
  protected readonly pulseScore = signal(94);

  protected readonly attentionItems = ATTENTION_TRANSACTIONS;
}
