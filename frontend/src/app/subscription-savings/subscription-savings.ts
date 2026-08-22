import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface SavingOption {
  readonly id: 'cancel' | 'pause' | 'keep';
  readonly label: string;
  readonly description: string;
  readonly monthlySaving: string;
  readonly yearlySaving: string;
}

@Component({
  imports: [RouterLink],
  selector: 'app-subscription-savings',
  styleUrl: './subscription-savings.scss',
  templateUrl: './subscription-savings.html',
})
export class SubscriptionSavings {
  protected readonly selectedOptionId = signal<SavingOption['id']>('cancel');

  protected readonly options: readonly SavingOption[] = [
    { id: 'cancel', label: 'Cancel Spotify', description: 'Largest saving after the detected price increase', monthlySaving: 'CHF 9.90', yearlySaving: 'CHF 118.80' },
    { id: 'pause', label: 'Pause for 3 months', description: 'Take a break and keep your account', monthlySaving: 'CHF 9.90', yearlySaving: 'CHF 29.70' },
    { id: 'keep', label: 'Keep my plan', description: 'No changes to your subscription', monthlySaving: 'CHF 0.00', yearlySaving: 'CHF 0.00' },
  ];

  protected readonly selectedOption = computed(() =>
    this.options.find((option) => option.id === this.selectedOptionId()) ?? this.options[0],
  );

  protected selectOption(id: SavingOption['id']): void {
    this.selectedOptionId.set(id);
  }
}
