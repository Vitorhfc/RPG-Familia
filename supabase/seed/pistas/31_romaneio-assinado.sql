-- Pista do CASO CAIS: O romaneio assinado duas vezes  (slug: romaneio-assinado)
-- Área: Arquivos. Três níveis.

begin;

insert into pistas (id, slug, titulo, especialidade_id, tipo, ordem)
values (
  md5('pista|romaneio-assinado')::uuid,
  'romaneio-assinado',
  'O romaneio assinado duas vezes',
  (select id from especialidades where nome = 'Arquivos'),
  'normal',
  20
)
on conflict (id) do update set
  slug = excluded.slug, titulo = excluded.titulo,
  especialidade_id = excluded.especialidade_id, tipo = excluded.tipo, ordem = excluded.ordem;

insert into pista_niveis (id, pista_id, nivel, texto) values
  (
    md5('pista-nivel|romaneio-assinado|1')::uuid,
    md5('pista|romaneio-assinado')::uuid,
    1,
    $txt$O romaneio do Estrela Baixa fecha em 40 fardos. A assinatura da conferente está na última linha.$txt$
  ),
  (
    md5('pista-nivel|romaneio-assinado|2')::uuid,
    md5('pista|romaneio-assinado')::uuid,
    2,
    $txt$A assinatura da conferente aparece duas vezes na mesma linha, uma por cima da outra, com um traço de caneta entre as duas.

Romaneio é papel de via única: ninguém assina duas vezes sem motivo.$txt$
  ),
  (
    md5('pista-nivel|romaneio-assinado|3')::uuid,
    md5('pista|romaneio-assinado')::uuid,
    3,
    $txt$Passando o dedo na dobra do papel, aparece o que estava escondido: a primeira assinatura é de Selma Dorneles, a segunda é de outra mão e tem um rabico de caneta azul que não existe na primeira.

Selma foi chamada para conferir às 05h20, quarenta minutos antes de o navio sair, e o turno dela no cais 7 começava às 06h. Alguém assinou por ela antes de ela chegar.$txt$
  )
on conflict (id) do update set nivel = excluded.nivel, texto = excluded.texto;

delete from pista_niveis
where pista_id = md5('pista|romaneio-assinado')::uuid
  and id <> all (array[
    md5('pista-nivel|romaneio-assinado|1')::uuid,
    md5('pista-nivel|romaneio-assinado|2')::uuid,
    md5('pista-nivel|romaneio-assinado|3')::uuid
  ]);

delete from pista_nivel_midias
where pista_nivel_id in (
  select id from pista_niveis where pista_id = md5('pista|romaneio-assinado')::uuid
)
and id <> all (array[]::uuid[]);

insert into pista_npcs (pista_id, npc_id) values
  (md5('pista|romaneio-assinado')::uuid, md5('npc|selma-dorneles')::uuid)
on conflict do nothing;

delete from pista_npcs
where pista_id = md5('pista|romaneio-assinado')::uuid
  and npc_id <> all (array[md5('npc|selma-dorneles')::uuid]);

-- Sessão a que esta pista pertence (rode 00_sessoes.sql antes).
update pistas set sessao_id = md5('sessao|caso-cais')::uuid
where id = md5('pista|romaneio-assinado')::uuid;

commit;
