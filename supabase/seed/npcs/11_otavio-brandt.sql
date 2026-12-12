-- NPC: Otávio Brandt  (slug: otavio-brandt)
-- visivel_inicio = false: só aparece na lista dos jogadores depois de uma pista ligada a ele
-- ser liberada, ou de o mestre revelar manualmente.

insert into npcs (id, slug, nome, foto_path, resumo, visivel_inicio)
values (
  md5('npc|otavio-brandt')::uuid,
  'otavio-brandt',
  'Otávio Brandt',
  null,
  'Vizinho do 12-B. Ouviu uma discussão às 23h40 e tem certeza de que foi "uma discussão de casal, dessas que não dão em nada".',
  false
)
on conflict (id) do update set
  slug = excluded.slug,
  nome = excluded.nome,
  foto_path = excluded.foto_path,
  resumo = excluded.resumo,
  visivel_inicio = excluded.visivel_inicio;

-- Sessão a que este NPC pertence (rode 00_sessoes.sql antes).
update npcs set sessao_id = md5('sessao|caso-aurelia')::uuid
where id = md5('npc|otavio-brandt')::uuid;
