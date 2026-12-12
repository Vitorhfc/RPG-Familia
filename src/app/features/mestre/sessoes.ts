import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DadosService } from '../../core/dados.service';
import type { SessaoDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

/**
 * Seleção de sessão de caso. Só existe nesta tela: jogador e quadro não escolhem caso,
 * eles simplesmente passam a ver o que o mestre colocou na mesa.
 */
@Component({
  selector: 'app-mestre-sessoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.carregando()) {
      <div class="esqueleto"></div>
    }
    @if (store.erro()) {
      <p class="aviso aviso--erro">{{ store.erro() }}</p>
    }
    @if (store.aviso()) {
      <p class="aviso aviso--ok">{{ store.aviso() }}</p>
    }

    <p class="texto-menor texto-suave">
      Trocar a sessão troca os enigmas e as pistas de todas as telas, em tempo real. Nada é apagado:
      o que o outro caso já tem fica guardado e volta quando você escolher ele de novo. A marcação de
      "vez de" é limpa na troca.
    </p>

    @for (sessao of sessoes(); track sessao.id) {
      <section class="cartao sessao" [class.sessao--ativa]="sessao.ativa">
        <header class="sessao__cabeca">
          <h2 class="cartao__titulo">{{ sessao.nome }}</h2>
          @if (sessao.ativa) {
            <span class="chip chip--novo">na mesa</span>
          }
        </header>

        @if (sessao.descricao) {
          <p class="texto-menor texto-suave">{{ sessao.descricao }}</p>
        }

        <p class="texto-menor sessao__numeros">
          {{ sessao.pistas }} pistas · {{ sessao.npcs }} NPCs · {{ sessao.liberacoes }} liberação(ões)
          já entregues
        </p>

        @if (!sessao.ativa) {
          <button class="btn btn--primario" [disabled]="store.ocupado()" (click)="colocarNaMesa(sessao)">
            Colocar este caso na mesa
          </button>
        } @else {
          <p class="texto-menor" style="color: var(--cor-destaque)">
            É este que jogadores e quadro estão vendo agora.
          </p>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--fresta);
    }
    .sessao__cabeca {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .sessao--ativa {
      border-color: var(--cor-destaque);
    }
    .sessao__numeros {
      color: var(--cor-texto-apagado);
      margin: 6px 0 12px;
    }
  `,
})
export class Sessoes {
  private readonly dados = inject(DadosService);
  readonly store = inject(MestreStore);

  readonly sessoes = computed(() => this.store.catalogo()?.sessoes ?? []);

  async colocarNaMesa(sessao: SessaoDto): Promise<void> {
    if (!confirm(`Colocar "${sessao.nome}" na mesa? As telas de jogador e o quadro mudam na hora.`)) {
      return;
    }
    await this.store.executar(
      () => this.dados.setSessaoAtiva(this.store.senha, sessao.id),
      `Caso ativo agora: ${sessao.nome}.`,
    );
  }
}
