import { Routes } from '@angular/router';
import { authGuard } from '@core/guards/auth.guard';
import { roleGuard } from '@core/guards/role.guard';

/**
 * Découpage volontaire en 2 layouts distincts (cf. CDC 4.1 "isoler le module POS
 * tactile des interfaces d'administration") :
 * - pos-layout   : plein écran, tactile, pour le module Caisse
 * - main-layout  : navigation classique, pour catalogue/stock/clients/stats/admin
 */
export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'pos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/pos-layout/pos-layout.component').then((m) => m.PosLayoutComponent),
    loadChildren: () => import('./features/pos/pos.routes').then((m) => m.POS_ROUTES),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      { path: '', redirectTo: 'catalog', pathMatch: 'full' },
      {
        path: 'catalog',
        canActivate: [roleGuard(['ADMIN'])],
        loadChildren: () => import('./features/catalog/catalog.routes').then((m) => m.CATALOG_ROUTES),
      },
      {
        path: 'stock',
        canActivate: [roleGuard(['ADMIN'])],
        loadChildren: () => import('./features/stock/stock.routes').then((m) => m.STOCK_ROUTES),
      },
      {
        path: 'clients',
        loadChildren: () => import('./features/clients/clients.routes').then((m) => m.CLIENTS_ROUTES),
      },
      {
        path: 'sales',
        canActivate: [roleGuard(['ADMIN', 'CASHIER'])],
        loadChildren: () => import('./features/sales/sales.routes').then((m) => m.SALES_ROUTES),
      },
      {
        // Protégé ADMIN uniquement (CDC 4.3 : écrans stats interdits au caissier)
        path: 'stats',
        canActivate: [roleGuard(['ADMIN'])],
        loadChildren: () => import('./features/stats/stats.routes').then((m) => m.STATS_ROUTES),
      },
      {
        // Protégé ADMIN uniquement (CDC 4.3 : configuration des prix, comptes utilisateurs)
        path: 'admin',
        canActivate: [roleGuard(['ADMIN'])],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'catalog' },
];
