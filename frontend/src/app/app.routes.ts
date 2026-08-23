import { Routes } from '@angular/router';
import { companyClientGuard, privateClientGuard } from './core/auth/client-access.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in | Pulse Bank',
    loadComponent: () => import('./login/login').then(({ Login }) => Login),
  },
  {
    path: 'company',
    title: 'Company Anomaly Review | Pulse Bank',
    canActivate: [companyClientGuard],
    loadComponent: () =>
      import('./company/company-dashboard').then(({ CompanyDashboard }) => CompanyDashboard),
  },
  {
    path: 'radar',
    title: 'Financial Decision Radar | Pulse Bank',
    canActivate: [companyClientGuard],
    loadComponent: () =>
      import('./financial-radar/financial-radar').then(({ FinancialRadar }) => FinancialRadar),
  },
  {
    path: '',
    title: 'Pulse Bank Overview',
    canActivate: [privateClientGuard],
    loadComponent: () => import('./overview/overview').then(({ Overview }) => Overview),
  },
  {
    path: 'activity/confirmed',
    title: 'Activity Confirmed | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./activity-confirmed/activity-confirmed').then(({ ActivityConfirmed }) => ActivityConfirmed),
  },
  {
    path: 'activity/unrecognized',
    title: 'Account Secured | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./activity-unrecognized/activity-unrecognized').then(
        ({ ActivityUnrecognized }) => ActivityUnrecognized,
      ),
  },
  {
    path: 'activity',
    title: 'Your Daily Summary | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./activity-summary/activity-summary').then(({ ActivitySummary }) => ActivitySummary),
  },
  {
    path: 'activity/:transactionId',
    title: 'Transaction Details | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./activity-detail/activity-detail').then(({ ActivityDetail }) => ActivityDetail),
  },
  {
    path: 'subscriptions',
    title: 'Review Subscriptions | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./subscriptions/subscriptions').then(({ Subscriptions }) => Subscriptions),
  },
  {
    path: 'subscriptions/savings',
    title: 'Personalized Savings Plan | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./subscription-savings/subscription-savings').then(
        ({ SubscriptionSavings }) => SubscriptionSavings,
      ),
  },
  {
    path: 'pulse/how-it-works',
    title: 'How Financial Pulse Works | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () =>
      import('./pulse-explainer/pulse-explainer').then(
        ({ PulseExplainer }) => PulseExplainer,
      ),
  },
  {
    path: 'accounts',
    title: 'Your Accounts | Pulse Bank',
    canActivate: [privateClientGuard],
    loadComponent: () => import('./accounts/accounts').then(({ Accounts }) => Accounts),
  },
  { path: '**', redirectTo: 'login' },
];
