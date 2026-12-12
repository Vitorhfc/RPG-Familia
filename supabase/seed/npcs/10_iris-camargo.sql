-- NPC: Íris Camargo  (slug: iris-camargo)
-- Rode este arquivo de novo depois de editar: ele substitui, nunca duplica.

insert into npcs (id, slug, nome, foto_path, resumo, visivel_inicio)
values (
  md5('npc|iris-camargo')::uuid,
  'iris-camargo',
  'Íris Camargo',
  null, -- caminho no bucket "midias", ex.: 'npcs/6f1c9a2e-4b77-4c1d-9a0f-1d2e3f4a5b6c.jpg'
  'Recepcionista do 4º andar. Sabe quem entra, quem sai e anota tudo num caderno que não empresta.',
  true
)
on conflict (id) do update set
  slug = excluded.slug,
  nome = excluded.nome,
  foto_path = excluded.foto_path,
  resumo = excluded.resumo,
  visivel_inicio = excluded.visivel_inicio;

-- Sessão a que este NPC pertence (rode 00_sessoes.sql antes).
update npcs set sessao_id = md5('sessao|caso-aurelia')::uuid
where id = md5('npc|iris-camargo')::uuid;
