import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/settings/settings.component').then((m) => m.SettingsComponent),
  },
];
