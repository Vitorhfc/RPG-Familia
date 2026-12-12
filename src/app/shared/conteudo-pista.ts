import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { NpcResumoDto, PistaPublicaDto } from '../core/supabase.dto';
import { BotaoFixar } from './botao-fixar';
import { MidiasComponent } from './midias';
import { NotaComponent } from './nota';

/**
 * A pista grande: texto do nível alcançado, mídias, NPCs ligados, nota e fixação.
 * Deliberadamente não existe nada que revele que há outros níveis.
 */
@Component({
  selector: 'app-conteudo-pista',
  imports: [BotaoFixar, MidiasComponent, NotaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="modal__topo">
      <div>
        <h2 class="pista__titulo">{{ pista().titulo }}</h2>
        <div class="pista__etiquetas">
          @if (pista().especialidade) {
            <span class="chip">{{ pista().especialidade }}</span>
          }
          @if (pista().tipo === 'global') {
            <span class="chip">Comunicado da agência</span>
          }
        </div>
      </div>
      <button class="btn btn--estreito" (click)="fechar.emit()">Fechar</button>
    </header>

    <p class="conteudo-pista">{{ pista().texto }}</p>

    <app-midias [midias]="pista().midias" />

    @if (pista().npcs.length > 0) {
      <section class="pista__npcs">
        <h3 class="pista__subtitulo">Nomes citados</h3>
        @for (npc of pista().npcs; track npc.id) {
          <button class="chip chip--clique" type="button" (click)="npcSelecionado.emit(npc)">
            {{ npc.nome }}
          </button>
        }
      </section>
    }

    @if (personagemId()) {
      <div class="cartao__rodape">
        <app-botao-fixar
          [personagemId]="personagemId()"
          tipo="pista"
          [refId]="pista().id"
          [fixacaoId]="fixacaoId()"
          [indice]="indice()"
          (mudou)="mudouFixacao.emit($event)"
        />
      </div>
    }

    <app-nota tipo="pista" [refId]="pista().id" [textoInicial]="pista().nota" />
  `,
  styles: `
    .pista__titulo {
      margin-bottom: 4px;
    }
    .pista__etiquetas {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .pista__npcs {
      margin-top: 18px;
    }
    .pista__subtitulo,
    .npc__subtitulo {
      font-size: var(--texto-menor);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--cor-texto-suave);
      margin: 0 0 8px;
    }
    .chip--clique {
      background: var(--cor-superficie);
      border-color: var(--cor-borda-forte);
      color: var(--cor-investigacao);
      cursor: pointer;
      margin: 0 6px 6px 0;
      min-height: 34px;
    }
    .chip--clique:hover {
      border-color: var(--cor-investigacao);
    }
  `,
})
export class ConteudoPistaComponent {
  readonly pista = input.required<PistaPublicaDto>();
  /** Quando vem um detetive, o botão de fixar aparece; no quadro ele fica escondido. */
  readonly personagemId = input<string | null>(null);
  readonly fixacaoId = input<string | null>(null);
  readonly indice = input(0);

  readonly fechar = output<void>();
  readonly npcSelecionado = output<NpcResumoDto>();
  readonly mudouFixacao = output<{ fixacaoId: string | null }>();
}
