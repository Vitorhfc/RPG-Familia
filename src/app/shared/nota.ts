import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ErroApi } from '../core/erros';
import { DadosService } from '../core/dados.service';

type Estado = 'livre' | 'digitando' | 'salvando' | 'salvo' | 'erro';

/**
 * Nota compartilhada de uma pista ou NPC.
 * Salva com debounce; se alguém escrever ao mesmo tempo, vale a última escrita (o banco decide).
 * Enquanto o campo está em foco nada que veio de fora sobrescreve o texto digitado.
 */
@Component({
  selector: 'app-nota',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cartao nota">
      <h3 class="nota__titulo">Anotações da equipe</h3>
      <textarea
        #campo
        rows="4"
        [disabled]="somenteLeitura()"
        [ngModel]="texto()"
        (ngModelChange)="aoDigitar($event)"
        (focus)="editando.set(true)"
        (blur)="aoSairDoCampo()"
        placeholder="O que vocês descobriram sobre isso?"
      ></textarea>
      <p class="texto-menor texto-suave nota__status">
        @switch (estado()) {
          @case ('digitando') { Salvando quando você parar de digitar… }
          @case ('salvando') { Salvando… }
          @case ('salvo') { Salvo. Todo mundo vê esta anotação. }
          @case ('erro') { <span class="aviso aviso--erro">{{ erro() }}</span> }
          @default { Todo mundo vê e edita esta mesma anotação. }
        }
      </p>
    </section>
  `,
  styles: `
    .nota {
      margin-top: 16px;
    }
    .nota__titulo {
      margin: 0 0 8px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-size: var(--texto-menor);
      color: var(--cor-texto-suave);
    }
    .nota textarea {
      width: 100%;
      font: inherit;
      font-size: var(--texto-base);
      color: var(--cor-texto);
      background: var(--cor-fundo-suave);
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio-suave);
      padding: 10px 12px;
      resize: vertical;
    }
    .nota__status {
      margin: 6px 0 0;
      min-height: 1.4em;
    }
  `,
})
export class NotaComponent {
  private readonly dados = inject(DadosService);

  readonly tipo = input.required<'pista' | 'npc'>();
  readonly refId = input.required<string>();
  readonly textoInicial = input('');
  readonly somenteLeitura = input(false);

  readonly texto = signal(this.textoInicial());
  readonly estado = signal<Estado>('livre');
  readonly erro = signal<string | null>(null);
  /** true enquanto o usuário está no campo ou aguardando o save sair. */
  readonly editando = signal(false);

  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private ultimoEnviado = this.textoInicial();

  constructor() {
    effect(() => {
      const deFora = this.textoInicial();
      if (!this.editando() && deFora !== this.ultimoEnviado) {
        this.texto.set(deFora);
        this.ultimoEnviado = deFora;
      }
    });
  }

  readonly ocupado = computed(() => this.estado() === 'salvando');

  aoDigitar(valor: string): void {
    this.texto.set(valor);
    this.estado.set('digitando');
    this.editando.set(true);
    this.reagendar();
  }

  aoSairDoCampo(): void {
    if (this.estado() === 'digitando') {
      this.enviar();
    } else {
      this.editando.set(false);
    }
  }

  private reagendar(): void {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
    }
    this.temporizador = setTimeout(() => this.enviar(), 900);
  }

  private async enviar(): Promise<void> {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    const valor = this.texto();
    if (valor === this.ultimoEnviado) {
      this.estado.set('livre');
      this.editando.set(false);
      return;
    }
    this.estado.set('salvando');
    try {
      await this.dados.salvarNota(this.tipo(), this.refId(), valor);
      this.ultimoEnviado = valor;
      this.estado.set('salvo');
    } catch (e) {
      this.estado.set('erro');
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível salvar a anotação.');
    } finally {
      this.editando.set(false);
    }
  }
}
