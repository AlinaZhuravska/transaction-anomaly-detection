import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Pulse Bank Overview',
    loadComponent: () => import('./overview/overview').then(({ Overview }) => Overview),
  },
  {
    path: 'activity/confirmed',
    title: 'Activity Confirmed | Pulse Bank',
    loadComponent: () =>
      import('./activity-confirmed/activity-confirmed').then(({ ActivityConfirmed }) => ActivityConfirmed),
  },
  {
    path: 'activity/unrecognized',
    title: 'Account Secured | Pulse Bank',
    loadComponent: () =>
      import('./activity-unrecognized/activity-unrecognized').then(
        ({ ActivityUnrecognized }) => ActivityUnrecognized,
      ),
  },
  {
    path: 'activity',
    title: 'Your Daily Summary | Pulse Bank',
    loadComponent: () =>
      import('./activity-summary/activity-summary').then(({ ActivitySummary }) => ActivitySummary),
  },
  {
    path: 'activity/:transactionId',
    title: 'Transaction Details | Pulse Bank',
    loadComponent: () =>
      import('./activity-detail/activity-detail').then(({ ActivityDetail }) => ActivityDetail),
  },
  {
    path: 'subscriptions',
    title: 'Review Subscriptions | Pulse Bank',
    loadComponent: () =>
      import('./subscriptions/subscriptions').then(({ Subscriptions }) => Subscriptions),
  },
  {
    path: 'subscriptions/savings',
    title: 'Personalized Savings Plan | Pulse Bank',
    loadComponent: () =>
      import('./subscription-savings/subscription-savings').then(
        ({ SubscriptionSavings }) => SubscriptionSavings,
      ),
  },
  {
    path: 'pulse/how-it-works',
    title: 'How Financial Pulse Works | Pulse Bank',
    loadComponent: () =>
      import('./pulse-explainer/pulse-explainer').then(
        ({ PulseExplainer }) => PulseExplainer,
      ),
  },
  {
    path: 'accounts',
    title: 'Your Accounts | Pulse Bank',
    loadComponent: () => import('./accounts/accounts').then(({ Accounts }) => Accounts),
  },
  { path: '**', redirectTo: '' },
];
