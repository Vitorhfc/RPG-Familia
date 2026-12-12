import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ErroApi } from '../core/erros';
import { DadosService } from '../core/dados.service';
import { posicaoInicial } from './posicao-quadro';

/** Botão fixar/tirar do quadro, com o erro do banco (limite, sessão trocada) mostrado ao lado. */
@Component({
  selector: 'app-botao-fixar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      class="btn"
      [class.btn--primario]="!fixacaoId()"
      [disabled]="ocupado() || personagemId() === null"
      (click)="alternar()"
    >
      {{ fixacaoId() ? 'Tirar do quadro' : rotulo() }}
    </button>
    @if (avisos()) {
      <span class="texto-menor aviso aviso--erro fixar__aviso">{{ avisos() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .fixar__aviso {
      border: none;
      background: none;
      padding: 0;
      color: var(--cor-perigo);
    }
  `,
})
export class BotaoFixar {
  private readonly dados = inject(DadosService);

  readonly personagemId = input<string | null>(null);
  readonly tipo = input.required<'pista' | 'npc'>();
  readonly refId = input.required<string>();
  readonly fixacaoId = input<string | null>(null);
  readonly rotulo = input('Fixar no quadro');
  /** Quantos cards o detetive já tem: só serve para a posição de estreia não sobrepor. */
  readonly indice = input(0);

  readonly mudou = output<{ fixacaoId: string | null }>();

  readonly ocupado = signal(false);
  readonly avisos = signal<string | null>(null);

  async alternar(): Promise<void> {
    const personagem = this.personagemId();
    if (!personagem || this.ocupado()) {
      return;
    }
    this.ocupado.set(true);
    this.avisos.set(null);
    try {
      const atual = this.fixacaoId();
      if (atual) {
        await this.dados.desfixar(atual);
        this.mudou.emit({ fixacaoId: null });
      } else {
        const { x, y } = posicaoInicial(this.indice());
        const criada = await this.dados.fixar(personagem, this.tipo(), this.refId(), x, y);
        this.mudou.emit({ fixacaoId: criada });
      }
    } catch (e) {
      this.avisos.set(e instanceof ErroApi ? e.message : 'Não foi possível mexer no quadro.');
    } finally {
      this.ocupado.set(false);
    }
  }
}
