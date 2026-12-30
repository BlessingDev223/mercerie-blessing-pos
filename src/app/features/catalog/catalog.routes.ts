import { Routes } from '@angular/router';

export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/product-list/product-list.component').then((m) => m.ProductListComponent),
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/product-form/product-form.component').then((m) => m.ProductFormComponent),
  },
  {
    path: ':id/edit',
    loadComponent: () =>
      import('./pages/product-form/product-form.component').then((m) => m.ProductFormComponent),
  },
  {
    path: ':id/labels',
    loadComponent: () =>
      import('./pages/label-print/label-print.component').then((m) => m.LabelPrintComponent),
  },
];
