import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RealtimeService } from '../../core/realtime.service';
import { SessaoService } from '../../core/sessao.service';
import type { LinhaEstado } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

const ABAS = [
  { rota: 'liberacao', rotulo: 'Liberação' },
  { rota: 'calculadora', rotulo: 'Calculadora' },
  { rota: 'jogadores', rotulo: 'Jogadores' },
  { rota: 'npcs', rotulo: 'NPCs' },
  { rota: 'sessoes', rotulo: 'Sessões' },
  { rota: 'configuracoes', rotulo: 'Configurações' },
  { rota: 'regras', rotulo: 'Regras' },
];

/** Casca da área do mestre: cabeçalho com o caso na mesa e as abas das telas. */
@Component({
  selector: 'app-painel-mestre',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="aplicacao">
      <header class="topo">
        <div class="topo__marca">
          Mesa do mestre
          <small>{{ casoAtivo() }}</small>
        </div>
        <button class="btn btn--estreito" (click)="sair()">Sair</button>
      </header>

      <nav class="abas abas-mestre">
        @for (aba of abas; track aba.rota) {
          <a
            class="abas__botao"
            routerLinkActive="abas__botao--ativa"
            [routerLink]="[aba.rota]"
            >{{ aba.rotulo }}</a
          >
        }
      </nav>

      <router-outlet />
    </div>
  `,
  styles: `
    .abas-mestre {
      flex-wrap: wrap;
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--cor-fundo);
    }
    .abas-mestre .abas__botao {
      flex: 0 0 auto;
      padding-inline: 10px;
    }
    .abas__botao--ativa {
      color: var(--cor-destaque);
      border-bottom-color: var(--cor-destaque);
    }
  `,
})
export class Painel implements OnInit, OnDestroy {
  private readonly store = inject(MestreStore);
  private readonly sessao = inject(SessaoService);
  private readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);

  readonly abas = ABAS;
  readonly casoAtivo = computed(() => this.store.catalogo()?.sessao_nome ?? 'carregando…');

  private parar: (() => void)[] = [];

  async ngOnInit(): Promise<void> {
    await this.store.carregar();
    /* Se outro dispositivo trocar de caso, esta mesa vê o catálogo trocar também. */
    this.parar.push(
      this.realtime.escutar<LinhaEstado>('estado_jogo', () => {
        void this.store.carregar();
      }),
    );
  }

  ngOnDestroy(): void {
    for (const parar of this.parar) {
      parar();
    }
  }

  async sair(): Promise<void> {
    this.sessao.sairComoMestre();
    await this.router.navigate(['/']);
  }
}
