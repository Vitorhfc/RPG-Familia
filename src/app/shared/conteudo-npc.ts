import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { SupabaseService } from '../core/supabase.service';
import type { NpcDetalheDto, PistaPublicaDto } from '../core/supabase.dto';
import { BotaoFixar } from './botao-fixar';
import { NotaComponent } from './nota';

/**
 * Tela do NPC: quem é, o que a equipe já descobriu sobre ele e a nota compartilhada.
 * A lista de pistas é a que qualquer detetive já recebeu, no maior nível alcançado por alguém.
 */
@Component({
  selector: 'app-conteudo-npc',
  imports: [BotaoFixar, NotaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="modal__topo">
      <div class="npc__cabeca">
        @if (foto()) {
          <img class="npc__foto" [src]="foto()" [alt]="npc().nome" />
        } @else {
          <div class="npc__foto npc__foto--vazia" aria-hidden="true">{{ inicias() }}</div>
        }
        <div>
          <h2 class="npc__nome">{{ npc().nome }}</h2>
          @if (npc().sessao) {
            <span class="chip">{{ npc().sessao }}</span>
          }
        </div>
      </div>
      <button class="btn btn--estreito" (click)="fechar.emit()">Fechar</button>
    </header>

    <p class="conteudo-pista">{{ npc().resumo }}</p>

    <section class="npc__pistas">
      <h3 class="npc__subtitulo">O que já sabemos sobre esta pessoa</h3>
      @if (npc().pistas.length === 0) {
        <p class="estado-vazio">Nenhuma pista fala deste nome ainda.</p>
      }
      @for (pista of npc().pistas; track pista.id) {
        <article class="cartao cartao--acao npc__pista" (click)="pistaSelecionada.emit(pista)">
          <h4 class="cartao__titulo">{{ pista.titulo }}</h4>
          @if (pista.especialidade) {
            <span class="chip">{{ pista.especialidade }}</span>
          }
          <p class="texto-menor texto-suave npc__resumo-pista">{{ pista.texto }}</p>
        </article>
      }
    </section>

    @if (personagemId()) {
      <div class="cartao__rodape">
        <app-botao-fixar
          [personagemId]="personagemId()"
          tipo="npc"
          [refId]="npc().id"
          [fixacaoId]="fixacaoId()"
          [rotulo]="'Fixar ' + npc().nome + ' no quadro'"
          [indice]="indice()"
          (mudou)="mudouFixacao.emit($event)"
        />
      </div>
    }

    <app-nota tipo="npc" [refId]="npc().id" [textoInicial]="npc().nota" />
  `,
  styles: `
    .npc__cabeca {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .npc__nome {
      margin: 0 0 4px;
    }
    .npc__foto {
      width: 64px;
      height: 64px;
      object-fit: cover;
      border-radius: var(--raio-suave);
      border: 1px solid var(--cor-borda-forte);
      background: var(--cor-superficie);
    }
    .npc__foto--vazia {
      display: grid;
      place-items: center;
      font-family: var(--fonte-titulo);
      font-size: 1.4rem;
      color: var(--cor-destaque);
    }
    .npc__pistas {
      margin-top: 18px;
      display: grid;
      gap: 10px;
    }
    .npc__pista {
      padding: 12px;
    }
    .npc__resumo-pista {
      margin: 6px 0 0;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .npc__subtitulo {
      font-size: var(--texto-menor);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--cor-texto-suave);
      margin: 0 0 8px;
    }
  `,
})
export class ConteudoNpcComponent {
  private readonly supabase = inject(SupabaseService);

  readonly npc = input.required<NpcDetalheDto>();
  readonly personagemId = input<string | null>(null);
  readonly fixacaoId = input<string | null>(null);
  readonly indice = input(0);

  readonly fechar = output<void>();
  readonly pistaSelecionada = output<PistaPublicaDto>();
  readonly mudouFixacao = output<{ fixacaoId: string | null }>();

  foto(): string | null {
    return this.supabase.urlMidia(this.npc().foto_path);
  }

  inicias(): string {
    return this.npc()
      .nome.split(/\s+/)
      .map((parte) => parte[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
}
