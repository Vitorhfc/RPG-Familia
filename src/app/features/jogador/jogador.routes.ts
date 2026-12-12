import { Routes } from '@angular/router';

export const JOGADOR_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./ficha').then((m) => m.Ficha),
  },
];
