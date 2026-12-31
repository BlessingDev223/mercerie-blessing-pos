import { Routes } from '@angular/router';

export const STATS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'accounts',
    loadComponent: () =>
      import('./pages/accounts-activity/accounts-activity.component').then(
        (m) => m.AccountsActivityComponent,
      ),
  },
];
