export const COLUNAS_DO_QUADRO = 4;
export const PASSO_X = 292;
export const PASSO_Y = 208;

/** Lugar de estreia de um card novo: cascata pela ordem de chegada, sem depender do quadro aberto. */
export function posicaoInicial(indice: number): { x: number; y: number } {
  const i = Math.max(0, Math.floor(indice));
  return { x: 24 + (i % COLUNAS_DO_QUADRO) * PASSO_X, y: 24 + Math.floor(i / COLUNAS_DO_QUADRO) * PASSO_Y };
}
