import { Routes } from '@angular/router';
import { mestreGuard } from '../../core/mestre.guard';

export const MESTRE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [mestreGuard],
    loadComponent: () => import('./painel').then((m) => m.Painel),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'liberacao' },
      { path: 'liberacao', loadComponent: () => import('./liberacao').then((m) => m.Liberacao) },
      { path: 'calculadora', loadComponent: () => import('./calculadora').then((m) => m.Calculadora) },
      { path: 'jogadores', loadComponent: () => import('./jogadores').then((m) => m.Jogadores) },
      { path: 'npcs', loadComponent: () => import('./npcs').then((m) => m.NpcsMestre) },
      { path: 'sessoes', loadComponent: () => import('./sessoes').then((m) => m.Sessoes) },
      {
        path: 'configuracoes',
        loadComponent: () => import('./configuracoes').then((m) => m.Configuracoes),
      },
      { path: 'regras', loadComponent: () => import('./regras').then((m) => m.Regras) },
    ],
  },
];
