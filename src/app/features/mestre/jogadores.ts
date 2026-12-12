import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ErroApi } from '../../core/erros';
import { DadosService } from '../../core/dados.service';
import type { EventoHistoricoDto, PanoramaMestreDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

const ORIGENS: Record<string, string> = {
  manual: 'manual',
  calculadora: 'pela calculadora',
  rebaixado: 'ajustada depois',
  removida: 'removida',
};

/** O que cada detetive já tem — com nível visível só aqui — e o histórico das liberações. */
@Component({
  selector: 'app-mestre-jogadores',
  imports: [FormsModule],
  templateUrl: './jogadores.html',
  styles: `
    :host {
      display: grid;
      gap: var(--fresta);
    }
    .dossiê__cabeca {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dossiê__cabeca .btn {
      margin-left: auto;
    }
    .chip-group {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .lista-pistas {
      margin-top: 8px;
    }
    .linha-pista {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 10px;
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid var(--cor-borda);
    }
    .linha-pista strong {
      font-family: var(--fonte-titulo);
    }
    .linha-pista p {
      margin: 2px 0 0;
    }
    .linha-pista select {
      font: inherit;
      font-size: var(--texto-menor);
      color: var(--cor-texto);
      background: var(--cor-fundo-suave);
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio-suave);
      padding: 6px 8px;
      min-height: 36px;
    }
    .historico {
      margin: 0;
      padding-left: 18px;
      font-size: var(--texto-menor);
      color: var(--cor-texto-suave);
      display: grid;
      gap: 4px;
      max-height: 340px;
      overflow: auto;
    }
    .historico time {
      color: var(--cor-texto-apagado);
      font-variant-numeric: tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Jogadores implements OnInit {
  private readonly dados = inject(DadosService);
  private readonly store = inject(MestreStore);

  readonly panorama = signal<PanoramaMestreDto | null>(null);
  readonly historico = signal<EventoHistoricoDto[]>([]);
  readonly carregando = signal(true);
  readonly ocupado = signal(false);
  readonly erro = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly aberto = signal<Set<string>>(new Set());

  readonly personagens = computed(() => this.panorama()?.personagens ?? []);

  async ngOnInit(): Promise<void> {
    await this.carregar();
  }

  async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      const senha = this.store.senha;
      const [panorama, historico] = await Promise.all([
        this.dados.jogadores(senha),
        this.dados.historico(senha, 40),
      ]);
      this.panorama.set(panorama);
      this.historico.set(historico);
      this.erro.set(null);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível ler as pastas.');
    } finally {
      this.carregando.set(false);
    }
  }

  alternar(id: string): void {
    const novos = new Set(this.aberto());
    if (novos.has(id)) {
      novos.delete(id);
    } else {
      novos.add(id);
    }
    this.aberto.set(novos);
  }

  estaAberto(id: string): boolean {
    return this.aberto().has(id);
  }

  /** Nível 0 = tirar a pista do detetive; qualquer outro = subir ou descer o nível. */
  async ajustar(personagemId: string, pistaId: string, nivel: number): Promise<void> {
    if (this.ocupado()) {
      return;
    }
    this.ocupado.set(true);
    this.erro.set(null);
    this.aviso.set(null);
    try {
      await this.dados.ajustarLiberacao(this.store.senha, personagemId, pistaId, nivel);
      this.aviso.set(nivel === 0 ? 'Pista removida do detetive.' : `Nível ajustado para ${nivel}.`);
      await this.carregar();
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'O ajuste não aconteceu.');
      await this.carregar();
    } finally {
      this.ocupado.set(false);
    }
  }

  origem(origem: string): string {
    return ORIGENS[origem] ?? origem;
  }

  data(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? ''
      : d.toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
  }
}
