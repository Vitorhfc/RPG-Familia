-- Pista: Carta de contratação  (slug: carta-de-contratacao)
-- Pista GLOBAL: o mestre libera para todos de uma vez no painel.
-- Este arquivo é a fonte da verdade da pista: um nível apagado aqui desaparece do banco.

begin;

insert into pistas (id, slug, titulo, especialidade_id, tipo, ordem)
values (
  md5('pista|carta-de-contratacao')::uuid,
  'carta-de-contratacao',
  'Carta de contratação',
  null, -- global / sem área: ninguém é especialista nela
  'global',
  10
)
on conflict (id) do update set
  slug = excluded.slug,
  titulo = excluded.titulo,
  especialidade_id = excluded.especialidade_id,
  tipo = excluded.tipo,
  ordem = excluded.ordem;

insert into pista_niveis (id, pista_id, nivel, texto) values
  (
    md5('pista-nivel|carta-de-contratacao|1')::uuid,
    md5('pista|carta-de-contratacao')::uuid,
    1,
    $txt$CONTRATO DE PRESTAÇÃO DE SERVIÇOS

A Agência ÍRIS contrata os serviços da equipe abaixo pelo prazo de 90 dias para "revisão de conformidade" no Edifício Aurelia.

Assinatura: D. Salgado, diretora.
Data: 3 de março.$txt$
  ),
  (
    md5('pista-nivel|carta-de-contratacao|2')::uuid,
    md5('pista|carta-de-contratacao')::uuid,
    2,
    $txt$CONTRATO DE PRESTAÇÃO DE SERVIÇOS

A Agência ÍRIS contrata os serviços da equipe abaixo pelo prazo de 90 dias para "revisão de conformidade" no Edifício Aurelia.

No rodapé, a mão de alguém rabiscou: "revisão de conformidade = ninguém pode saber que a gente esteve lá".

Cláusula 7: em caso de interrupção do contrato, todo material da auditoria retorna à diretoria em 24 horas.

Assinatura: D. Salgado, diretora.
Data: 3 de março.$txt$
  )
on conflict (id) do update set
  nivel = excluded.nivel,
  texto = excluded.texto;

delete from pista_niveis
where pista_id = md5('pista|carta-de-contratacao')::uuid
  and id <> all (array[
    md5('pista-nivel|carta-de-contratacao|1')::uuid,
    md5('pista-nivel|carta-de-contratacao|2')::uuid
  ]);

-- Esta pista não tem mídias. Para adicionar, inclua as linhas abaixo e troque o
-- delete final para listar os ids correspondentes.
--
-- insert into pista_nivel_midias (id, pista_nivel_id, tipo, storage_path, legenda, ordem) values
--   (md5('pista-midia|carta-de-contratacao|1|1')::uuid,
--    md5('pista-nivel|carta-de-contratacao|1')::uuid,
--    'imagem',
--    'pistas/carta-de-contratacao/2f6b1c4e-9a10-4b6c-8d3e-7a5b4c3d2e1f.jpg',
--    'Página 1 do contrato', 1)
-- on conflict (id) do update set storage_path = excluded.storage_path, legenda = excluded.legenda;

delete from pista_nivel_midias
where pista_nivel_id in (
  select id from pista_niveis where pista_id = md5('pista|carta-de-contratacao')::uuid
)
and id <> all (array[]::uuid[]);

delete from pista_npcs
where pista_id = md5('pista|carta-de-contratacao')::uuid
  and npc_id <> all (array[]::uuid[]);

-- Sessão a que esta pista pertence (rode 00_sessoes.sql antes).
update pistas set sessao_id = md5('sessao|caso-aurelia')::uuid
where id = md5('pista|carta-de-contratacao')::uuid;

commit;
