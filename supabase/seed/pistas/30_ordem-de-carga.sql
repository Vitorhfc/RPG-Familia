-- Pista do CASO CAIS: Ordem de carga  (slug: ordem-de-carga)
-- Global: o mestre libera para todos no começo do caso.

begin;

insert into pistas (id, slug, titulo, especialidade_id, tipo, ordem)
values (
  md5('pista|ordem-de-carga')::uuid,
  'ordem-de-carga',
  'Ordem de carga',
  null,
  'global',
  10
)
on conflict (id) do update set
  slug = excluded.slug, titulo = excluded.titulo,
  especialidade_id = excluded.especialidade_id, tipo = excluded.tipo, ordem = excluded.ordem;

insert into pista_niveis (id, pista_id, nivel, texto) values
  (
    md5('pista-nivel|ordem-de-carga|1')::uuid,
    md5('pista|ordem-de-carga')::uuid,
    1,
    $txt$ORDEM DE CARGA 118-B

Navio: Estrela Baixa. Saída: 4 de abril, 06h00.
Carga declarada: 40 fardos de sal grosso, 600 kg.
Destino: Pedras Brancas.
Assinatura do capitão: A. Quirino.$txt$
  )
on conflict (id) do update set nivel = excluded.nivel, texto = excluded.texto;

delete from pista_niveis
where pista_id = md5('pista|ordem-de-carga')::uuid
  and id <> all (array[md5('pista-nivel|ordem-de-carga|1')::uuid]);

delete from pista_nivel_midias
where pista_nivel_id in (
  select id from pista_niveis where pista_id = md5('pista|ordem-de-carga')::uuid
)
and id <> all (array[]::uuid[]);

insert into pista_npcs (pista_id, npc_id) values
  (md5('pista|ordem-de-carga')::uuid, md5('npc|selma-dorneles')::uuid)
on conflict do nothing;

delete from pista_npcs
where pista_id = md5('pista|ordem-de-carga')::uuid
  and npc_id <> all (array[md5('npc|selma-dorneles')::uuid]);

-- Sessão a que esta pista pertence (rode 00_sessoes.sql antes).
update pistas set sessao_id = md5('sessao|caso-cais')::uuid
where id = md5('pista|ordem-de-carga')::uuid;

commit;
