import type { Provider } from '@angular/core';
import { RealtimeService } from '../app/core/realtime.service';
import { SupabaseService } from '../app/core/supabase.service';

/** Conteúdo fixo usado pelos testes de tela: duas pistas, um NPC, um caso ativo. */
export const SENHA_TESTE = 'mestre-de-teste';

export const PISTA_1 = {
  id: 't1',
  slug: 'o-email-apagado',
  titulo: 'O e-mail apagado',
  tipo: 'normal' as const,
  especialidade: 'Informática',
  texto: 'A mensagem foi removida do servidor, mas o cabeçalho sobreviveu no backup.',
  midias: [],
  npcs: [{ id: 'n1', slug: 'iris-camargo', nome: 'Íris Camargo', foto_path: null, resumo: 'Arquivista.' }],
  nota: '',
  fixacao_id: null,
};

export const PISTA_2 = {
  id: 't2',
  slug: 'carta-de-contratacao',
  titulo: 'Carta de contratação',
  tipo: 'global' as const,
  especialidade: null,
  texto: 'A agência contratou os serviços de vocês para um caso antigo.',
  midias: [{ id: 'm1', tipo: 'imagem' as const, path: 'pistas/x.png', legenda: 'Digital do envelope', ordem: 1 }],
  npcs: [],
  nota: '',
  fixacao_id: 'f2',
};

export const NPC_1 = {
  id: 'n1',
  slug: 'iris-camargo',
  nome: 'Íris Camargo',
  foto_path: null,
  resumo: 'Trabalha no arquivo da doca desde que o predecessor sumiu.',
};

export const PERSONAGEM_1 = {
  id: 'p1',
  titulo: 'Hacker',
  descricao_curta: 'Lê o que a cidade esqueceu de apagar.',
  habilidade_especial_titulo: 'Rastro',
  habilidade_especial_texto: 'Reconstrói comunicações apagadas.',
  especialidade_id: 'e1',
  limite_fixacoes: null,
  ordem: 1,
};

export const ESTADO = {
  vez_de_personagem_id: null,
  vez_de: null,
  limite_fixacoes_padrao: 3,
  revisao_pistas: 4,
  revisao_npcs: 1,
  revisao_notas: 0,
  sessao_ativa_id: 's1',
  sessao_atual: 'Caso Áurelia',
  sessao_descricao: 'O incêndio da doca.',
};

export const SESSAO_ATIVA = {
  id: 's1',
  slug: 'caso-aurelia',
  nome: 'Caso Áurelia',
  descricao: 'O incêndio da doca.',
  ordem: 1,
  ativa: true,
  pistas: 2,
  npcs: 1,
  liberacoes: 3,
};

export const SESSAO_NOVA = {
  id: 's2',
  slug: 'caso-cais',
  nome: 'Caso Cais',
  descricao: 'O romaneio que não fecha.',
  ordem: 2,
  ativa: false,
  pistas: 2,
  npcs: 1,
  liberacoes: 0,
};

export const CATALOGO = {
  sessao_id: SESSAO_ATIVA.id,
  sessao_nome: SESSAO_ATIVA.nome,
  sessao_ativa: true,
  sessoes: [SESSAO_ATIVA, SESSAO_NOVA],
  personagens: [
    { id: PERSONAGEM_1.id, titulo: PERSONAGEM_1.titulo, ordem: 1, especialidade: 'Informática', limite_fixacoes: null },
    { id: 'p2', titulo: 'Legista', ordem: 2, especialidade: 'Medicina Legal', limite_fixacoes: 4 },
  ],
  pistas: [
    {
      id: PISTA_1.id,
      slug: PISTA_1.slug,
      titulo: PISTA_1.titulo,
      tipo: 'normal' as const,
      ordem: 1,
      especialidade: 'Informática',
      niveis: [
        { nivel: 1, texto: 'Nada além de um aviso de exclusão.', midias: [] },
        { nivel: 2, texto: 'O cabeçalho sobreviveu no backup.', midias: [] },
        { nivel: 3, texto: 'A exclusão foi feita por um login interno.', midias: [] },
      ],
      npcs: [{ id: NPC_1.id, nome: NPC_1.nome }],
    },
    {
      id: PISTA_2.id,
      slug: PISTA_2.slug,
      titulo: PISTA_2.titulo,
      tipo: 'global' as const,
      ordem: 2,
      especialidade: null,
      niveis: [{ nivel: 1, texto: 'A agência contratou vocês.', midias: [] }],
      npcs: [],
    },
  ],
  npcs: [
    { id: NPC_1.id, nome: NPC_1.nome, slug: NPC_1.slug, visivel_inicio: false, revelados_para: [], para_todos: false },
  ],
};

export interface RpgFake {
  chamadas: { rpc: [string, Record<string, unknown>][] };
  fixacoes: Record<string, unknown>[];
  /** Cópia mutável do catálogo: as ações de mestre (troca de sessão) mexem aqui. */
  catalogo: typeof CATALOGO;
  /** Cópia mutável do estado da mesa: é o que jogador e quadro leem no cabeçalho. */
  estado: typeof ESTADO;
  provedores: Provider[];
}

/**
 * Troca o SupabaseService por um backend em memória.
 * Os testes de tela verificam o que aparece (e o que nunca pode aparecer), não o banco.
 */
export function criarRpgFake(opcoes: { minhasPistas?: unknown[]; npcs?: unknown[]; quadro?: unknown[] } = {}): RpgFake {
  const rpg: RpgFake = {
    chamadas: { rpc: [] },
    fixacoes: [],
    catalogo: structuredClone(CATALOGO),
    estado: structuredClone(ESTADO),
    provedores: [],
  };

  const minhasPistas = opcoes.minhasPistas ?? [
    { pista: PISTA_1, liberada_em: '2026-11-13T10:00:00Z', d20_anotado: 12, novidade: true },
    { pista: PISTA_2, liberada_em: '2026-11-13T09:00:00Z', d20_anotado: null, novidade: false },
  ];
  const npcs = opcoes.npcs ?? [{ ...NPC_1, nota: '', fixacao_id: null }];
  const quadro = opcoes.quadro ?? [];

  const supabase = {
    configurado: true,
    urlMidia: (path: string | null) => (path ? `https://fake.supabase.co/object/public/midias/${path}` : null),
    listar: async (tabela: string) =>
      structuredClone(
        tabela === 'fixacoes'
          ? rpg.fixacoes
          : tabela === 'especialidades'
            ? [{ id: 'e1', nome: 'Informática' }]
            : [PERSONAGEM_1],
      ),
    criarCanal: () => ({
      on: () => ({ subscribe: () => undefined }),
    }),
    removerCanal: async () => undefined,
    rpc: async (nome: string, args: Record<string, unknown> = {}) => {
      rpg.chamadas.rpc.push([nome, args]);
      switch (nome) {
        case 'get_minhas_pistas':
          return structuredClone(minhasPistas);
        case 'get_npcs_encontrados':
          return structuredClone(npcs);
        case 'get_npc':
          return { ...NPC_1, nota: '', pistas: [PISTA_1], sessao: 'Caso Áurelia' };
        case 'get_quadro':
          return structuredClone(quadro);
        case 'get_estado':
          return structuredClone(rpg.estado);
        case 'get_sessoes':
          return structuredClone(rpg.catalogo.sessoes);
        case 'get_mestre_catalogo':
          return structuredClone(rpg.catalogo);
        case 'get_mestre_jogadores':
          return {
            personagens: rpg.catalogo.personagens.map((p) => ({
              ...p,
              limite_fixacoes: 3,
              fixado_no_quadro: 0,
              pistas: [
                {
                  pista_id: PISTA_1.id,
                  titulo: PISTA_1.titulo,
                  tipo: 'normal',
                  nivel_atual: 2,
                  niveis_existentes: [1, 2, 3],
                  d20_anotado: 9,
                  lida: true,
                  atualizado_em: '2026-11-13T10:00:00Z',
                },
              ],
            })),
            estado: rpg.estado,
          };
        case 'get_mestre_historico':
          return [
            {
              id: 'h1',
              personagem: 'Hacker',
              pista: PISTA_1.titulo,
              nivel: 2,
              d20_anotado: 9,
              origem: 'manual',
              criado_em: '2026-11-13T10:00:00Z',
            },
          ];
        case 'set_sessao_ativa': {
          const escolhida = args['p_sessao'];
          for (const s of rpg.catalogo.sessoes) {
            s.ativa = s.id === escolhida;
          }
          rpg.catalogo.sessao_id = String(escolhida);
          rpg.catalogo.sessao_nome = rpg.catalogo.sessoes.find((s) => s.ativa)?.nome ?? '';
          rpg.catalogo.sessao_ativa = true;
          const ativa = rpg.catalogo.sessoes.find((s) => s.ativa);
          rpg.estado.sessao_ativa_id = String(escolhida);
          rpg.estado.sessao_atual = ativa?.nome ?? '';
          rpg.estado.sessao_descricao = ativa?.descricao ?? '';
          return undefined;
        }
        case 'liberar_pista':
          return { liberada_para: args['p_personagens'] === null ? 2 : 1 };
        case 'validar_senha_mestre':
          if (args['p_senha'] !== SENHA_TESTE) {
            throw new Error('SENHA_INVALIDA: senha do mestre errada.');
          }
          return undefined;
        case 'fixar': {
          const id = `f${rpg.fixacoes.length + 1}`;
          rpg.fixacoes.push({
            id,
            personagem_id: args['p_personagem'],
            tipo: args['p_tipo'],
            ref_id: args['p_ref_id'],
            x: args['p_x'],
            y: args['p_y'],
          });
          return id;
        }
        case 'desfixar':
          rpg.fixacoes = rpg.fixacoes.filter((f) => f['id'] !== args['p_fixacao']);
          return undefined;
        case 'mover_fixacao': {
          const alvo = rpg.fixacoes.find((f) => f['id'] === args['p_fixacao']);
          if (alvo) {
            alvo['x'] = args['p_x'];
            alvo['y'] = args['p_y'];
          }
          return undefined;
        }
        case 'salvar_nota':
          return '2026-11-13T11:00:00Z';
        default:
          return null;
      }
    },
  } as unknown as SupabaseService;

  rpg.provedores = [
    { provide: SupabaseService, useValue: supabase },
    {
      provide: RealtimeService,
      useValue: { escutar: () => () => undefined } as unknown as RealtimeService,
    },
  ];
  return rpg;
}
