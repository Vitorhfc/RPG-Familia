/** As RPCs levantam erros no formato `CODIGO: texto`. Aqui viram mensagens de interface. */
export class ErroApi extends Error {
  constructor(
    readonly codigo: string,
    message: string,
  ) {
    super(message);
    this.name = 'ErroApi';
  }
}

const MENSAGENS: Record<string, string> = {
  SENHA_INCORRETA: 'Senha do mestre incorreta.',
  BLOQUEADO: 'Muitas tentativas de senha. Aguarde um instante e tente outra vez.',
  LIMITE_FIXACOES: 'Você já fixou o máximo de pistas no quadro. Tire uma para fixar outra.',
  SEM_PERMISSAO: 'Isso ainda não foi liberado para este detetive.',
  SESSAO_INATIVA:
    'Esse conteúdo é de outro caso. Peça ao mestre para colocar a sessão certa na mesa.',
  NIVEL_INEXISTENTE: 'Esta pista não tem o nível escolhido.',
  DADOS_INVALIDOS: 'Os dados enviados não são válidos.',
  CONFIRMACAO: 'Confirmação obrigatória para apagar a partida.',
  SEM_CONEXAO: 'Sem conexão com o servidor do caso. Verifique a internet e tente de novo.',
  NAO_CONFIGURADO:
    'O projeto ainda não está ligado a um Supabase. Edite src/environments/environment.ts.',
  INTERNO: 'O banco ainda não está preparado. Rode as migrations e o seed.',
};

export function traduzErro(bruto: string | null | undefined): ErroApi {
  const texto = (bruto ?? '').trim();
  const combinado = /^([A-Z][A-Z_]+):\s*(.*)$/s.exec(texto);
  const codigo = combinado?.[1] ?? 'DESCONHECIDO';
  if (MENSAGENS[codigo]) {
    return new ErroApi(codigo, MENSAGENS[codigo]);
  }
  if (/failed to fetch|networkerror|loaddown/i.test(texto)) {
    return new ErroApi('SEM_CONEXAO', MENSAGENS['SEM_CONEXAO']);
  }
  const restante = (combinado?.[2] ?? texto).replace(/\s+/g, ' ').trim();
  return new ErroApi(codigo, restante || 'Algo deu errado. Tente de novo.');
}
