import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DadosService } from '../../core/dados.service';
import type { NpcCatalogoDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

/** Revelação manual de NPCs: para a mesa inteira ou para um detetive só. */
@Component({
  selector: 'app-mestre-npcs',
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
      NPCs do caso <strong>{{ store.catalogo()?.sessao_nome }}</strong>. Um nome que entre numa pista
      liberada aparece sozinho na pasta do detetive; isto aqui é para quando você apresenta alguém
      antes de qualquer pista.
    </p>

    @if (npcs().length === 0) {
      <p class="estado-vazio">Este caso ainda não tem NPCs cadastrados.</p>
    }

    @for (npc of npcs(); track npc.id) {
      <section class="cartao npc">
        <header class="npc__cabeca">
          <h2 class="cartao__titulo">{{ npc.nome }}</h2>
          @if (npc.visivel_inicio) {
            <span class="chip">já nasce em cena</span>
          }
          @if (npc.para_todos) {
            <span class="chip chip--novo">revelado para a mesa</span>
          }
        </header>

        <div class="npc__acoes">
          <button
            class="btn btn--estreito"
            [disabled]="store.ocupado() || npc.para_todos || npc.visivel_inicio"
            (click)="revelar(npc, null)"
          >
            {{ npc.para_todos ? 'Todos já viram' : 'Revelar para todos' }}
          </button>
          @for (p of personagens(); track p.id) {
            <button
              class="btn btn--estreito btn--fantasma"
              [disabled]="store.ocupado() || jaViu(npc, p.id)"
              (click)="revelar(npc, [p.id])"
            >
              {{ jaViu(npc, p.id) ? p.titulo + ' ✓' : 'Só ' + p.titulo }}
            </button>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--fresta);
    }
    .npc__cabeca {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .npc__acoes {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 10px;
    }
  `,
})
export class NpcsMestre {
  private readonly dados = inject(DadosService);
  readonly store = inject(MestreStore);

  readonly npcs = computed(() => this.store.catalogo()?.npcs ?? []);
  readonly personagens = computed(() => this.store.catalogo()?.personagens ?? []);

  jaViu(npc: NpcCatalogoDto, personagemId: string): boolean {
    return npc.para_todos || npc.revelados_para.includes(personagemId);
  }

  async revelar(npc: NpcCatalogoDto, alvos: string[] | null): Promise<void> {
    const rotulo = alvos === null ? 'para toda a mesa' : `para ${this.personagens().find((p) => p.id === alvos[0])?.titulo}`;
    await this.store.executar(
      () => this.dados.revelarNpc(this.store.senha, npc.id, alvos),
      `${npc.nome} revelado ${rotulo}.`,
    );
  }
}
