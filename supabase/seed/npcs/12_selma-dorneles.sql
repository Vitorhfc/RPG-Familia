-- NPC: Selma Dorneles  (slug: selma-dorneles) — pertence ao Caso Cais.

insert into npcs (id, slug, nome, foto_path, resumo, visivel_inicio)
values (
  md5('npc|selma-dorneles')::uuid,
  'selma-dorneles',
  'Selma Dorneles',
  null,
  'Conferente do cais 7. Assina o romaneio de toda carga que entra e sai, e não assina o que não viu.',
  false
)
on conflict (id) do update set
  slug = excluded.slug,
  nome = excluded.nome,
  foto_path = excluded.foto_path,
  resumo = excluded.resumo,
  visivel_inicio = excluded.visivel_inicio;

-- Sessão a que este NPC pertence (rode 00_sessoes.sql antes).
update npcs set sessao_id = md5('sessao|caso-cais')::uuid
where id = md5('npc|selma-dorneles')::uuid;
