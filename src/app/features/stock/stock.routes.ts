import { Routes } from '@angular/router';

export const STOCK_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/stock-overview/stock-overview.component').then((m) => m.StockOverviewComponent),
  },
  {
    path: 'movements',
    loadComponent: () =>
      import('./pages/stock-movements/stock-movements.component').then(
        (m) => m.StockMovementsComponent,
      ),
  },
  {
    path: 'suppliers',
    loadComponent: () =>
      import('./pages/supplier-list/supplier-list.component').then((m) => m.SupplierListComponent),
  },
  {
    path: 'suppliers/new',
    loadComponent: () =>
      import('./pages/supplier-form/supplier-form.component').then((m) => m.SupplierFormComponent),
  },
  {
    path: 'suppliers/:id/edit',
    loadComponent: () =>
      import('./pages/supplier-form/supplier-form.component').then((m) => m.SupplierFormComponent),
  },
  {
    path: 'inventory',
    loadComponent: () =>
      import('./pages/inventory-list/inventory-list.component').then((m) => m.InventoryListComponent),
  },
  {
    path: 'inventory/:id',
    loadComponent: () =>
      import('./pages/inventory-session/inventory-session.component').then(
        (m) => m.InventorySessionComponent,
      ),
  },
];
