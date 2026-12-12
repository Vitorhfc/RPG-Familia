/**
 * Regras de teste da seção 4 do sistema. Função pura: a interface só mostra o resultado
 * e o mestre decide. Nada aqui fala com o Supabase nem registra o teste.
 */

export type Faixa = 'especialista' | 'nao_especialista';

export interface TesteEntrada {
  /** d20 físico de quem testa, 1 a 20. */
  dadoTestador: number;
  /** Verdadeiro quando a especialidade do detetive é a área da pista. */
  testadorEspecialista: boolean;
  /** d20 do ajudante, quando a ação "ajudar outro jogador" foi usada. */
  dadoAjudante?: number | null;
  /** Verdadeiro quando o ajudante é especialista na área da pista (dobra o bônus). */
  ajudanteEspecialista?: boolean;
  /** Níveis que existem nesta pista, ex.: [1, 2, 3]. */
  niveisExistentes: number[];
}

export interface TesteResultado {
  bônus: number;
  total: number;
  faixa: Faixa;
  /** Nível que o resultado indica, antes de olhar o que a pista tem. */
  nivelBruto: number;
  /** O que o mestre deve confirmar (ou sobrescrever) no painel de liberação. */
  nivelSugerido: number;
  /** Passo a passo para conferência na mesa. */
  passos: string[];
}

export class DadoInvalidoError extends Error {
  constructor(valor: unknown) {
    super(`O dado precisa ser um número de 1 a 20 (recebido: ${String(valor)}).`);
    this.name = 'DadoInvalidoError';
  }
}

const FAIXA_ESPECIALISTA: [ate: number, nivel: number][] = [
  [5, 1],
  [10, 2],
  [15, 3],
  [20, 4],
];

const FAIXA_NAO_ESPECIALISTA: [ate: number, nivel: number][] = [
  [7, 1],
  [14, 2],
  [20, 3],
];

function validarDado(valor: number): void {
  if (!Number.isInteger(valor) || valor < 1 || valor > 20) {
    throw new DadoInvalidoError(valor);
  }
}

function lerFaixa(total: number, tabela: [number, number][]): number {
  for (const [ate, nivel] of tabela) {
    if (total <= ate) {
      return nivel;
    }
  }
  return tabela[tabela.length - 1][1];
}

/** Bônus do ajudante: 1-5 → +1, 6-10 → +2, 11-15 → +3, 16-20 → +4; dobra se ele é especialista. */
export function bonusDoAjudante(dado: number, especialista: boolean): number {
  validarDado(dado);
  return lerFaixa(dado, FAIXA_ESPECIALISTA) * (especialista ? 2 : 1);
}

/**
 * Ajusta o nível bruto ao que a pista realmente tem.
 * Se não existe nível igual ou menor, sobe para o menor nível disponível: não há conteúdo
 * mais raso para mostrar.
 */
export function ajustarAoExistente(nivel: number, existentes: number[]): number {
  const validos = [...existentes].filter((n) => Number.isInteger(n) && n >= 1 && n <= 4).sort((a, b) => a - b);
  if (validos.length === 0) {
    throw new Error('Esta pista não tem nenhum nível cadastrado.');
  }
  if (validos.includes(nivel)) {
    return nivel;
  }
  const menores = validos.filter((n) => n < nivel);
  return menores.length > 0 ? Math.max(...menores) : Math.min(...validos);
}

export function resolverTeste(entrada: TesteEntrada): TesteResultado {
  validarDado(entrada.dadoTestador);

  const passos: string[] = [];
  const temAjuda = entrada.dadoAjudante != null;

  let bônus = 0;
  if (temAjuda) {
    bônus = bonusDoAjudante(entrada.dadoAjudante as number, !!entrada.ajudanteEspecialista);
    passos.push(
      entrada.ajudanteEspecialista
        ? `Ajudante é especialista na área: bônus dobrou para +${bônus}.`
        : `Ajudante não é especialista: bônus +${bônus}.`,
    );
  }

  const total = entrada.dadoTestador + bônus;

  // Quem testa é especialista → faixa de especialista, sempre.
  // Não especialista sozinho → faixa de não especialista (teto nível 3).
  // Não especialista + ajudante especialista → entra na faixa de especialista.
  // Não especialista + ajudante não especialista → faixa de não especialista, mas passar de 20 libera 4.
  const usaFaixaEspecialista = entrada.testadorEspecialista || (!entrada.testadorEspecialista && temAjuda && !!entrada.ajudanteEspecialista);
  const faixa: Faixa = usaFaixaEspecialista ? 'especialista' : 'nao_especialista';

  let nivelBruto: number;
  if (usaFaixaEspecialista) {
    nivelBruto = total > 20 ? 4 : lerFaixa(total, FAIXA_ESPECIALISTA);
    passos.push(
      entrada.testadorEspecialista
        ? 'Testador é especialista na área da pista.'
        : 'Testador não é especialista, mas o ajudante é: usa a faixa de especialista.',
    );
    if (total > 20) {
      passos.push(`Total ${total} passou de 20: teto da faixa de especialista é nível 4.`);
    }
  } else {
    if (temAjuda && total > 20) {
      nivelBruto = 4;
      passos.push(`Total ${total} passou de 20 com ajuda de não especialista: libera nível 4.`);
    } else {
      nivelBruto = lerFaixa(total, FAIXA_NAO_ESPECIALISTA);
      passos.push(
        temAjuda
          ? 'Ajudante também não é especialista: usa a faixa de não especialista.'
          : 'Testador não é especialista e está sozinho: usa a faixa de não especialista.',
      );
      if (!temAjuda && nivelBruto === 3) {
        passos.push('Faixa de não especialista não alcança o nível 4 sozinho.');
      }
    }
  }

  passos.push(`Total: ${entrada.dadoTestador}${bônus ? ` + ${bônus}` : ''} = ${total} na faixa de ${usaFaixaEspecialista ? 'especialista' : 'não especialista'}.`);
  passos.push(`Nível indicado: ${nivelBruto}.`);

  const nivelSugerido = ajustarAoExistente(nivelBruto, entrada.niveisExistentes);
  if (nivelSugerido !== nivelBruto) {
    passos.push(
      `Esta pista tem os níveis [${[...entrada.niveisExistentes].sort((a, b) => a - b).join(', ')}]: sugerido ${nivelSugerido}.`,
    );
  }

  return { bônus, total, faixa, nivelBruto, nivelSugerido, passos };
}
