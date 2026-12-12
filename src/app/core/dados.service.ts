import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import type {
  CatalogoMestreDto,
  EstadoDto,
  FixacaoDto,
  MinhaPistaDto,
  NpcDetalheDto,
  NpcEncontradoDto,
  PanoramaMestreDto,
  PersonagemDto,
  SessaoDto,
  EventoHistoricoDto,
} from './supabase.dto';

/**
 * Todas as leituras e escritas do jogo passam por aqui.
 * O componente nunca escolhe o nome de uma coluna: recebe o jsonb já resolvido pela RPC.
 */
@Injectable({ providedIn: 'root' })
export class DadosService {
  private readonly supabase = inject(SupabaseService);

  /* ------------------------------- Base ------------------------------- */

  personagens(): Promise<PersonagemDto[]> {
    return this.supabase.listar<PersonagemDto>('personagens', 'ordem');
  }

  especialidades(): Promise<{ id: string; nome: string }[]> {
    return this.supabase.listar<{ id: string; nome: string }>('especialidades', 'nome');
  }

  estado(): Promise<EstadoDto> {
    return this.supabase.rpc<EstadoDto>('get_estado');
  }

  /* ------------------------------ Jogador ------------------------------ */

  minhasPistas(personagemId: string): Promise<MinhaPistaDto[]> {
    return this.supabase.rpc<MinhaPistaDto[]>('get_minhas_pistas', { p_personagem: personagemId });
  }

  npcsEncontrados(personagemId: string): Promise<NpcEncontradoDto[]> {
    return this.supabase.rpc<NpcEncontradoDto[]>('get_npcs_encontrados', {
      p_personagem: personagemId,
    });
  }

  npc(id: string): Promise<NpcDetalheDto> {
    return this.supabase.rpc<NpcDetalheDto>('get_npc', { p_npc: id });
  }

  marcarComoLida(personagemId: string, pistaId: string): Promise<void> {
    return this.supabase.rpc<void>('marcar_como_lida', {
      p_personagem: personagemId,
      p_pista: pistaId,
    });
  }

  /* ------------------------------- Quadro ------------------------------ */

  quadro(): Promise<FixacaoDto[]> {
    return this.supabase.rpc<FixacaoDto[]>('get_quadro');
  }

  fixar(personagemId: string, tipo: 'pista' | 'npc', refId: string, x = 0, y = 0): Promise<string> {
    return this.supabase.rpc<string>('fixar', {
      p_personagem: personagemId,
      p_tipo: tipo,
      p_ref_id: refId,
      p_x: x,
      p_y: y,
    });
  }

  desfixar(fixacaoId: string): Promise<void> {
    return this.supabase.rpc<void>('desfixar', { p_fixacao: fixacaoId });
  }

  moverFixacao(fixacaoId: string, x: number, y: number): Promise<void> {
    return this.supabase.rpc<void>('mover_fixacao', { p_fixacao: fixacaoId, p_x: x, p_y: y });
  }

  salvarNota(tipo: 'pista' | 'npc', refId: string, texto: string): Promise<string> {
    return this.supabase.rpc<string>('salvar_nota', {
      p_tipo: tipo,
      p_ref_id: refId,
      p_texto: texto,
    });
  }

  /* ------------------------------- Sessões ------------------------------ */

  sessoes(): Promise<SessaoDto[]> {
    return this.supabase.rpc<SessaoDto[]>('get_sessoes');
  }

  /* ------------------------------- Mestre ------------------------------ */

  /** Catálogo da sessão ativa: é o que o mestre mexe na mesa. */
  catalogo(senha: string): Promise<CatalogoMestreDto> {
    return this.supabase.rpc<CatalogoMestreDto>('get_mestre_catalogo', { p_senha: senha });
  }

  jogadores(senha: string): Promise<PanoramaMestreDto> {
    return this.supabase.rpc<PanoramaMestreDto>('get_mestre_jogadores', { p_senha: senha });
  }

  historico(senha: string, limite = 60): Promise<EventoHistoricoDto[]> {
    return this.supabase.rpc<EventoHistoricoDto[]>('get_mestre_historico', {
      p_senha: senha,
      p_limite: limite,
    });
  }

  liberarPista(
    senha: string,
    pistaId: string,
    personagens: string[] | null,
    nivel: number,
    d20: number | null,
    origem: 'manual' | 'calculadora' = 'manual',
  ): Promise<{ liberada_para: number }> {
    return this.supabase.rpc<{ liberada_para: number }>('liberar_pista', {
      p_senha: senha,
      p_pista: pistaId,
      p_personagens: personagens && personagens.length > 0 ? personagens : null,
      p_nivel: nivel,
      p_d20: d20,
      p_origem: origem,
    });
  }

  ajustarLiberacao(
    senha: string,
    personagemId: string,
    pistaId: string,
    nivel: number,
  ): Promise<void> {
    return this.supabase.rpc<void>('ajustar_liberacao', {
      p_senha: senha,
      p_personagem: personagemId,
      p_pista: pistaId,
      p_nivel: nivel,
    });
  }

  revelarNpc(senha: string, npcId: string, personagens: string[] | null): Promise<void> {
    return this.supabase.rpc<void>('revelar_npc', {
      p_senha: senha,
      p_npc: npcId,
      p_personagens: personagens && personagens.length > 0 ? personagens : null,
    });
  }

  setSessaoAtiva(senha: string, sessaoId: string): Promise<void> {
    return this.supabase.rpc<void>('set_sessao_ativa', {
      p_senha: senha,
      p_sessao: sessaoId,
    });
  }

  setVezDe(senha: string, personagemId: string | null): Promise<void> {
    return this.supabase.rpc<void>('set_vez_de', {
      p_senha: senha,
      p_personagem: personagemId ?? null,
    });
  }

  setLimitePadrao(senha: string, valor: number): Promise<void> {
    return this.supabase.rpc<void>('set_limite_fixacoes', { p_senha: senha, p_valor: valor });
  }

  setLimitePorPersonagem(senha: string, personagemId: string, valor: number | null): Promise<void> {
    return this.supabase.rpc<void>('set_limite_por_personagem', {
      p_senha: senha,
      p_personagem: personagemId,
      p_valor: valor,
    });
  }

  limparQuadro(senha: string): Promise<void> {
    return this.supabase.rpc<void>('limpar_quadro', { p_senha: senha });
  }

  /** Apaga a dinâmica do caso que está na mesa; os outros casos ficam intactos. */
  resetarJogo(senha: string): Promise<void> {
    return this.supabase.rpc<void>('resetar_jogo', {
      p_senha: senha,
      p_confirmacao: 'RESETAR',
    });
  }

  trocarSenha(senha: string, novaSenha: string): Promise<void> {
    return this.supabase.rpc<void>('trocar_senha', {
      p_senha: senha,
      p_nova_senha: novaSenha,
    });
  }
}
