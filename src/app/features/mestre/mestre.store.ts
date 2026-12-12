import { Injectable, inject, signal } from '@angular/core';
import { ErroApi } from '../../core/erros';
import { DadosService } from '../../core/dados.service';
import { SessaoService } from '../../core/sessao.service';
import type { CatalogoMestreDto, PistaCatalogoDto } from '../../core/supabase.dto';

/** O que a calculadora entrega para o painel de liberação. */
export interface PropostaLiberacao {
  pistaId: string;
  nivel: number;
  d20: number | null;
  personagens: string[] | null;
}

/**
 * Estado comum das telas do mestre: o catálogo da sessão ativa, o feedback das ações
 * e a proposta que a calculadora deixa para o painel confirmar.
 */
@Injectable({ providedIn: 'root' })
export class MestreStore {
  private readonly dados = inject(DadosService);
  private readonly sessao = inject(SessaoService);

  readonly catalogo = signal<CatalogoMestreDto | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly ocupado = signal(false);
  readonly proposta = signal<PropostaLiberacao | null>(null);

  get senha(): string {
    return this.sessao.senhaMestre ?? '';
  }

  async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      this.catalogo.set(await this.dados.catalogo(this.senha));
      this.erro.set(null);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível ler o catálogo do caso.');
    } finally {
      this.carregando.set(false);
    }
  }

  pista(id: string | null): PistaCatalogoDto | null {
    if (!id) {
      return null;
    }
    return this.catalogo()?.pistas.find((p) => p.id === id) ?? null;
  }

  /**
   * Executa uma ação de mestre, mostra o resultado e recarrega o catálogo.
   * Devolve true quando deu certo, para as telas decidirem se limpam o formulário.
   */
  async executar(acao: () => Promise<unknown>, sucesso: string): Promise<boolean> {
    if (this.ocupado()) {
      return false;
    }
    this.ocupado.set(true);
    this.erro.set(null);
    this.aviso.set(null);
    try {
      await acao();
      this.aviso.set(sucesso);
      await this.carregar();
      return true;
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'A ação não aconteceu. Tente de novo.');
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }

  propor(proposta: PropostaLiberacao): void {
    this.proposta.set(proposta);
  }

  consumirProposta(): PropostaLiberacao | null {
    const proposta = this.proposta();
    this.proposta.set(null);
    return proposta;
  }

  limparMensagens(): void {
    this.erro.set(null);
    this.aviso.set(null);
  }
}
