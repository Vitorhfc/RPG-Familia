import { Routes } from '@angular/router';

export const QUADRO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./quadro').then((m) => m.Quadro),
  },
];
