-- Pista: O registro do porteiro  (slug: o-registro-do-porteiro)
-- Sem área (todo teste nela é de não especialista) e com apenas 3 níveis:
-- a calculadora do mestre nunca vai sugerir nível 4 aqui.

begin;

insert into pistas (id, slug, titulo, especialidade_id, tipo, ordem)
values (
  md5('pista|o-registro-do-porteiro')::uuid,
  'o-registro-do-porteiro',
  'O registro do porteiro',
  null,
  'normal',
  30
)
on conflict (id) do update set
  slug = excluded.slug,
  titulo = excluded.titulo,
  especialidade_id = excluded.especialidade_id,
  tipo = excluded.tipo,
  ordem = excluded.ordem;

insert into pista_niveis (id, pista_id, nivel, texto) values
  (
    md5('pista-nivel|o-registro-do-porteiro|1')::uuid,
    md5('pista|o-registro-do-porteiro')::uuid,
    1,
    $txt$Livro de ocorrências da portaria, página de 3 de março. Três linhas normais e um espaço em branco de vinte minutos.$txt$
  ),
  (
    md5('pista-nivel|o-registro-do-porteiro|2')::uuid,
    md5('pista|o-registro-do-porteiro')::uuid,
    2,
    $txt$As linhas do livro dizem:

22h40 - entrega de gás, saída pelos fundos.
23h00 - "morador do 12-B bateu na portaria pedindo ajuda para o elevador". Anotado pelo porteiro Antero.
23h20 - "nada a declarar".

Entre 23h00 e 23h20 o espaço está em branco, e a letra muda no meio da página.$txt$
  ),
  (
    md5('pista-nivel|o-registro-do-porteiro|3')::uuid,
    md5('pista|o-registro-do-porteiro')::uuid,
    3,
    $txt$Com a lupa, dá para ver que a linha das 23h00 foi reescrita por cima de outra. Sob o "morador do 12-B" existe um nome começando com "R. Men".

Antero confirmou no plantão de 4 de março - e o plantão dele terminava às 22h30 de 3 de março. Quem escreveu depois disso não estava de serviço.$txt$
  )
on conflict (id) do update set
  nivel = excluded.nivel,
  texto = excluded.texto;

delete from pista_niveis
where pista_id = md5('pista|o-registro-do-porteiro')::uuid
  and id <> all (array[
    md5('pista-nivel|o-registro-do-porteiro|1')::uuid,
    md5('pista-nivel|o-registro-do-porteiro|2')::uuid,
    md5('pista-nivel|o-registro-do-porteiro|3')::uuid
  ]);

-- Exemplo de mídia (imagem). O arquivo precisa existir no bucket "midias" com este caminho.
insert into pista_nivel_midias (id, pista_nivel_id, tipo, storage_path, legenda, ordem) values
  (
    md5('pista-midia|o-registro-do-porteiro|2|1')::uuid,
    md5('pista-nivel|o-registro-do-porteiro|2')::uuid,
    'imagem',
    'pistas/o-registro-do-porteiro/7c1f4a90-2b6e-4d58-9f31-8ae0c1b2d3e4.jpg',
    'Página do dia 3 de março',
    1
  )
on conflict (id) do update set
  tipo = excluded.tipo,
  storage_path = excluded.storage_path,
  legenda = excluded.legenda,
  ordem = excluded.ordem;

delete from pista_nivel_midias
where pista_nivel_id in (
  select id from pista_niveis where pista_id = md5('pista|o-registro-do-porteiro')::uuid
)
and id <> all (array[
  md5('pista-midia|o-registro-do-porteiro|2|1')::uuid
]);

insert into pista_npcs (pista_id, npc_id) values
  (md5('pista|o-registro-do-porteiro')::uuid, md5('npc|otavio-brandt')::uuid),
  (md5('pista|o-registro-do-porteiro')::uuid, md5('npc|iris-camargo')::uuid)
on conflict do nothing;

delete from pista_npcs
where pista_id = md5('pista|o-registro-do-porteiro')::uuid
  and npc_id <> all (array[
    md5('npc|otavio-brandt')::uuid,
    md5('npc|iris-camargo')::uuid
  ]);

-- Sessão a que esta pista pertence (rode 00_sessoes.sql antes).
update pistas set sessao_id = md5('sessao|caso-aurelia')::uuid
where id = md5('pista|o-registro-do-porteiro')::uuid;

commit;
