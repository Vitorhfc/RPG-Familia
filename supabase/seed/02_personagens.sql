-- Personagens (fichas). Os jogadores escolhem pelo título; não existe nome de personagem.
-- Para adicionar um detetive, copie um bloco abaixo, troque o slug no md5 e o título.

begin;

insert into personagens (id, titulo, descricao_curta, habilidade_especial_titulo, habilidade_especial_texto, especialidade_id, limite_fixacoes, ordem) values
  (
    md5('personagem|hacker')::uuid,
    'Hacker',
    'Vive nas câmeras, nos servidores e nas senhas que alguém esqueceu de trocar.',
    'Acesso rápido',
    'Uma vez por caso, o Hacker pode pedir ao mestre uma olhada extra em um dispositivo eletrônico já encontrado, sem rolar dado.',
    md5('especialidade|informatica')::uuid,
    null,
    10
  ),
  (
    md5('personagem|bibliotecario')::uuid,
    'Bibliotecário',
    'Sabe onde procurar, sabe o que ignorar e lê letra de médico sem piscar.',
    'Índice mental',
    'Uma vez por caso, o Bibliotecário pode reler um documento já liberado no nível máximo que qualquer detetive já tenha alcançado.',
    md5('especialidade|arquivos')::uuid,
    null,
    20
  ),
  (
    md5('personagem|legista')::uuid,
    'Legista',
    'Traduz o que o corpo conta antes de qualquer um terminar a frase.',
    'Segunda opinião',
    'Uma vez por caso, o Legista pode rolar um dado de ajuda para outro detetive sem gastar a própria rodada.',
    md5('especialidade|medicina-legal')::uuid,
    4,
    30
  )
on conflict (id) do update set
  titulo = excluded.titulo,
  descricao_curta = excluded.descricao_curta,
  habilidade_especial_titulo = excluded.habilidade_especial_titulo,
  habilidade_especial_texto = excluded.habilidade_especial_texto,
  especialidade_id = excluded.especialidade_id,
  limite_fixacoes = excluded.limite_fixacoes,
  ordem = excluded.ordem;

commit;
