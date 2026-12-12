-- Sessões de caso. Cada sessão é um enigma completo: pistas, NPCs e dinâmica próprios.
-- O mestre escolhe qual delas está na mesa (Mestre → Sessões); jogador e quadro passam a
-- enxergar só o conteúdo da sessão ativa.
--
-- Para criar um caso novo: copie este bloco com um slug novo, crie os arquivos de
-- npcs/ e pistas/ apontando para md5('sessao|<seu-slug>') e rode tudo.

insert into sessoes (id, slug, nome, descricao, ordem) values
  (
    md5('sessao|caso-aurelia')::uuid,
    'caso-aurelia',
    'Caso Áurelia',
    'Um auditorio, um plantão que terminou cedo demais e uma escala editada depois da saída.',
    10
  ),
  (
    md5('sessao|caso-cais')::uuid,
    'caso-cais',
    'Caso Cais',
    'Carga declarada afundada com o barco inteiro e seco. Um caso de duas horas, para jogar depois.',
    20
  )
on conflict (id) do update set
  slug = excluded.slug,
  nome = excluded.nome,
  descricao = excluded.descricao,
  ordem = excluded.ordem;

-- A sessão ativa nunca pode apontar para uma sessão apagada.
update estado_jogo
   set sessao_ativa_id = (select min(s.id) from sessoes s)
 where id
   and (sessao_ativa_id is null or sessao_ativa_id not in (select id from sessoes));
