import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { ActivityConfirmed } from './activity-confirmed/activity-confirmed';
import { ActivityDetail } from './activity-detail/activity-detail';
import { ActivityUnrecognized } from './activity-unrecognized/activity-unrecognized';
import { BankingApiService } from './core/api/banking-api.service';
import { AccountDto, DashboardDto, TransactionDetailDto } from './core/api/banking-api.models';
import { Overview } from './overview/overview';

const transaction: TransactionDetailDto = {
  id: 'apple-store',
  accountId: 'everyday',
  merchantName: 'Apple Store',
  category: 'Electronics',
  iconKey: 'bag',
  amount: { currency: 'CHF', valueMinor: 148_000 },
  direction: 'debit',
  bookedAt: '2026-08-22T14:32:00+02:00',
  status: 'completed',
  attention: { score: 87, level: 'high', reason: 'Unusually high amount' },
  location: { city: 'Zürich', countryCode: 'CH', channel: 'physical' },
  anomaly: {
    score: 87,
    level: 'high',
    label: 'High anomaly',
    explanation: 'This transaction is different from your normal pattern.',
    factors: [
      { type: 'amount', result: 'Higher', description: 'Higher than usual', detail: 'Amount detail', unusual: true },
      { type: 'merchant', result: 'Familiar', description: 'Known merchant', detail: 'Merchant detail', unusual: false },
      { type: 'location', result: 'Normal', description: 'Usual location', detail: 'Location detail', unusual: false },
      { type: 'time', result: 'Normal', description: 'Usual time', detail: 'Time detail', unusual: false },
    ],
  },
  userDecision: 'pending',
};

const dashboard: DashboardDto = {
  user: { id: 'mira', firstName: 'Mira', timezone: 'Europe/Zurich', locale: 'en-CH' },
  period: 'month',
  totalBalance: { currency: 'CHF', valueMinor: 842_050 },
  pulse: {
    score: 94,
    status: 'normal',
    updatedAt: '2026-08-22T14:32:00+02:00',
    distribution: { normal: 94, unusual: 4, high: 2 },
  },
  attentionTransactions: [transaction, { ...transaction, id: 'uber', merchantName: 'Uber' }, { ...transaction, id: 'spotify', merchantName: 'Spotify' }],
};

const account: AccountDto = {
  id: 'everyday',
  name: 'Everyday account',
  type: 'current',
  maskedIban: 'CH93 ···· 4821',
  primaryCurrency: 'CHF',
  currentBalance: { currency: 'CHF', valueMinor: 592_050 },
  availableBalance: { currency: 'CHF', valueMinor: 592_050 },
  description: 'Main spending account',
};

const bankingApiStub = {
  getDashboard: () => of(dashboard),
  getTransaction: () => of(transaction),
  getAccounts: () => of([account]),
  submitTransactionDecision: () => of({
    transactionId: transaction.id,
    decision: 'recognized' as const,
    recordedAt: '2026-08-22T14:35:00+02:00',
  }),
};

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, ActivityConfirmed, ActivityDetail, ActivityUnrecognized, Overview],
      providers: [
        provideRouter(routes),
        { provide: BankingApiService, useValue: bankingApiStub },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ transactionId: transaction.id }),
              queryParamMap: convertToParamMap({ transaction: transaction.id }),
            },
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the transactions dashboard from the API', async () => {
    const fixture = TestBed.createComponent(Overview);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Good morning, Mira');
    expect(compiled.querySelectorAll('.attention-item')).toHaveLength(3);
  });

  it('should render API transaction analysis', async () => {
    const fixture = TestBed.createComponent(ActivityDetail);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Apple Store');
    expect(compiled.querySelectorAll('.factor')).toHaveLength(4);
  });

  it('should render the API-backed activity confirmation', async () => {
    const fixture = TestBed.createComponent(ActivityConfirmed);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('We’ve marked this as you');
    expect(compiled.querySelectorAll('.step-grid article')).toHaveLength(3);
  });

  it('should render the API-backed unrecognized activity response', async () => {
    const fixture = TestBed.createComponent(ActivityUnrecognized);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Your account is secure');
    expect(compiled.querySelectorAll('.protection-grid article')).toHaveLength(3);
  });
});
