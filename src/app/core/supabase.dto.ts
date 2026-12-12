/** Tipos devolvidos pelas RPCs e tabelas do Supabase (colunas em snake_case). */

export interface PersonagemDto {
  id: string;
  titulo: string;
  descricao_curta: string;
  habilidade_especial_titulo: string | null;
  habilidade_especial_texto: string | null;
  especialidade_id: string | null;
  limite_fixacoes: number | null;
  ordem: number;
}

export interface MidiaDto {
  id?: string;
  tipo: 'imagem' | 'audio' | 'video';
  path: string;
  legenda: string;
  ordem?: number;
}

export interface NpcResumoDto {
  id: string;
  slug: string;
  nome: string;
  foto_path: string | null;
  resumo: string;
}

/** Conteúdo de uma pista no nível alcançado. Nunca traz o número do nível. */
export interface PistaPublicaDto {
  id: string;
  slug: string;
  titulo: string;
  tipo: 'normal' | 'global';
  especialidade: string | null;
  texto: string;
  midias: MidiaDto[];
  npcs: NpcResumoDto[];
  nota: string;
  nota_atualizada_em?: string | null;
  fixacao_id?: string | null;
}

/** Item de get_minhas_pistas: o "novidade" é deliberadamente sem motivo visível. */
export interface MinhaPistaDto {
  pista: PistaPublicaDto;
  liberada_em: string;
  d20_anotado: number | null;
  novidade: boolean;
}

export interface NpcEncontradoDto extends NpcResumoDto {
  nota: string;
  fixacao_id: string | null;
}

export interface NpcDetalheDto extends NpcResumoDto {
  sessao?: string | null;
  nota: string;
  nota_atualizada_em?: string | null;
  pistas: PistaPublicaDto[];
}

interface FixacaoBaseDto {
  fixacao_id: string;
  x: number;
  y: number;
  personagem_id: string;
  quem_fixou: string;
}

export interface FixacaoPistaDto extends FixacaoBaseDto {
  tipo: 'pista';
  conteudo: PistaPublicaDto;
}

export interface FixacaoNpcDto extends FixacaoBaseDto {
  tipo: 'npc';
  conteudo: NpcResumoDto & { nota: string };
}

export type FixacaoDto = FixacaoPistaDto | FixacaoNpcDto;

export interface EstadoDto {
  vez_de_personagem_id: string | null;
  vez_de: string | null;
  limite_fixacoes_padrao: number;
  revisao_pistas: number;
  revisao_npcs: number;
  sessao_ativa_id: string | null;
  sessao_atual: string | null;
  sessao_descricao: string | null;
}

/** Uma sessão de caso: conjunto de pistas e NPCs que está na mesa. */
export interface SessaoDto {
  id: string;
  slug: string;
  nome: string;
  descricao: string;
  ordem: number;
  ativa: boolean;
  pistas: number;
  npcs: number;
  liberacoes: number;
}

export interface LinhaFixacao {
  id: string;
  personagem_id: string;
  tipo: 'pista' | 'npc';
  ref_id: string;
  x: number;
  y: number;
}

export interface LinhaNota {
  tipo: 'pista' | 'npc';
  ref_id: string;
  texto: string;
  atualizado_em: string;
}

export interface LinhaEstado {
  id: boolean;
  vez_de_personagem_id: string | null;
  limite_fixacoes_padrao: number;
  revisao_pistas: number;
  revisao_npcs: number;
  revisao_notas: number;
  sessao_ativa_id: string | null;
  atualizado_em: string;
}

/* ------------------------------ Mestre ------------------------------ */

export interface NivelCatalogoDto {
  nivel: number;
  texto: string;
  midias: Pick<MidiaDto, 'tipo' | 'path' | 'legenda'>[];
}

export interface PistaCatalogoDto {
  id: string;
  slug: string;
  titulo: string;
  tipo: 'normal' | 'global';
  ordem: number;
  especialidade: string | null;
  niveis: NivelCatalogoDto[];
  npcs: { id: string; nome: string }[];
}

export interface PersonagemCatalogoDto {
  id: string;
  titulo: string;
  ordem: number;
  especialidade: string | null;
  limite_fixacoes: number | null;
}

export interface NpcCatalogoDto {
  id: string;
  nome: string;
  slug: string;
  visivel_inicio: boolean;
  revelados_para: (string | null)[];
  para_todos: boolean;
}

export interface CatalogoMestreDto {
  sessao_id: string | null;
  sessao_nome: string | null;
  sessao_ativa: boolean;
  sessoes: SessaoDto[];
  personagens: PersonagemCatalogoDto[];
  pistas: PistaCatalogoDto[];
  npcs: NpcCatalogoDto[];
}

export interface PistaDoJogadorDto {
  pista_id: string;
  titulo: string;
  tipo: 'normal' | 'global';
  nivel_atual: number;
  niveis_existentes: number[];
  d20_anotado: number | null;
  lida: boolean;
  atualizado_em: string;
}

export interface JogadorPanoramaDto {
  id: string;
  titulo: string;
  ordem: number;
  especialidade: string | null;
  limite_fixacoes: number;
  fixado_no_quadro: number;
  pistas: PistaDoJogadorDto[];
}

export interface PanoramaMestreDto {
  personagens: JogadorPanoramaDto[];
  estado: EstadoDto;
}

export interface EventoHistoricoDto {
  id: string;
  personagem: string;
  pista: string;
  nivel: number;
  d20_anotado: number | null;
  origem: 'manual' | 'calculadora' | 'rebaixado' | 'removida';
  criado_em: string;
}
