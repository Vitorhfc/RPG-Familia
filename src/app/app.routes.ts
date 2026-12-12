import { Routes } from '@angular/router';
import { mestreGuard } from './core/mestre.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/entrada/entrada').then((m) => m.Entrada),
  },
  {
    path: 'jogador',
    loadChildren: () => import('./features/jogador/jogador.routes').then((m) => m.JOGADOR_ROUTES),
  },
  {
    path: 'quadro',
    loadChildren: () => import('./features/quadro/quadro.routes').then((m) => m.QUADRO_ROUTES),
  },
  {
    path: 'mestre',
    canActivate: [mestreGuard],
    loadChildren: () => import('./features/mestre/mestre.routes').then((m) => m.MESTRE_ROUTES),
  },
  { path: '**', redirectTo: '' },
];
