import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ExplanationItem {
  readonly id: 'amount' | 'merchant' | 'location' | 'time';
  readonly title: string;
  readonly description: string;
}

@Component({
  imports: [RouterLink],
  selector: 'app-pulse-explainer',
  styleUrl: './pulse-explainer.scss',
  templateUrl: './pulse-explainer.html',
})
export class PulseExplainer {
  protected readonly openQuestion = signal<string | null>('score');

  protected readonly signals: readonly ExplanationItem[] = [
    { id: 'amount', title: 'Amount', description: 'How the value compares with your usual purchases in the same category.' },
    { id: 'merchant', title: 'Merchant', description: 'Whether you have paid this business before and how often you shop there.' },
    { id: 'location', title: 'Location', description: 'Whether the payment location fits your usual account activity.' },
    { id: 'time', title: 'Time', description: 'Whether the day and time are typical for this kind of transaction.' },
  ];

  protected toggleQuestion(id: string): void {
    this.openQuestion.update((current) => current === id ? null : id);
  }
}
