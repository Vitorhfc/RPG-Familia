-- Pista: O e-mail apagado  (slug: o-email-apagado)
-- Área: Informática. Quatro níveis.
-- Os quatro textos abaixo são apenas placeholder estrutural: servem para testar o sistema
-- inteiro antes de a história real existir. Substitua pelo conteúdo definitivo.

begin;

insert into pistas (id, slug, titulo, especialidade_id, tipo, ordem)
values (
  md5('pista|o-email-apagado')::uuid,
  'o-email-apagado',
  'O e-mail apagado',
  (select id from especialidades where nome = 'Informática'),
  'normal',
  20
)
on conflict (id) do update set
  slug = excluded.slug,
  titulo = excluded.titulo,
  especialidade_id = excluded.especialidade_id,
  tipo = excluded.tipo,
  ordem = excluded.ordem;

insert into pista_niveis (id, pista_id, nivel, texto) values
  (
    md5('pista-nivel|o-email-apagado|1')::uuid,
    md5('pista|o-email-apagado')::uuid,
    1,
    $txt$O servidor de correio do 4º andar tem uma pasta de itens excluídos. Ontem, às 22h58, uma mensagem foi apagada da caixa de entrada de D. Salgado.$txt$
  ),
  (
    md5('pista-nivel|o-email-apagado|2')::uuid,
    md5('pista|o-email-apagado')::uuid,
    2,
    $txt$A mensagem apagada voltou do log do servidor.

Assunto: "Fechar".
Remetente: r.mendes@aurelia.com.br
Corpo: "Saiu do sistema às 23h. O resto é com você."

O envio foi 22h41, dezessete minutos antes de o registro do elevador parar.$txt$
  ),
  (
    md5('pista-nivel|o-email-apagado|3')::uuid,
    md5('pista|o-email-apagado')::uuid,
    3,
    $txt$A mensagem apagada voltou do log do servidor, com o cabeçalho completo.

Assunto: "Fechar".
Remetente: r.mendes@aurelia.com.br
Corpo: "Saiu do sistema às 23h. O resto é com você."

O cabeçalho mostra que a cópia oculta saiu de um terminal que a própria rede identifica como "RECEPCAO-04" - o computador da recepção, que fecha às 22h. Quem enviou estava com a chave do balcão.$txt$
  ),
  (
    md5('pista-nivel|o-email-apagado|4')::uuid,
    md5('pista|o-email-apagado')::uuid,
    4,
    $txt$Cabeçalho completo recuperado, incluindo o anexo que ninguém viu.

O anexo é uma planilha chamada "escala-marco.xlsx". A última alteração foi feita às 23h12, depois da saída registrada às 23h. A linha editada é a de 3 de março, coluna "portaria noturna", e o nome que estava lá foi substituído por um ponto e vírgula.

Ou seja: alguém apagou a escala depois de dizer que tinha ido embora.$txt$
  )
on conflict (id) do update set
  nivel = excluded.nivel,
  texto = excluded.texto;

delete from pista_niveis
where pista_id = md5('pista|o-email-apagado')::uuid
  and id <> all (array[
    md5('pista-nivel|o-email-apagado|1')::uuid,
    md5('pista-nivel|o-email-apagado|2')::uuid,
    md5('pista-nivel|o-email-apagado|3')::uuid,
    md5('pista-nivel|o-email-apagado|4')::uuid
  ]);

-- Mídias: nenhuma nesta pista de exemplo. Veja o arquivo 21 para a sintaxe.
delete from pista_nivel_midias
where pista_nivel_id in (
  select id from pista_niveis where pista_id = md5('pista|o-email-apagado')::uuid
)
and id <> all (array[]::uuid[]);

insert into pista_npcs (pista_id, npc_id) values
  (md5('pista|o-email-apagado')::uuid, md5('npc|iris-camargo')::uuid)
on conflict do nothing;

delete from pista_npcs
where pista_id = md5('pista|o-email-apagado')::uuid
  and npc_id <> all (array[
    md5('npc|iris-camargo')::uuid
  ]);

-- Sessão a que esta pista pertence (rode 00_sessoes.sql antes).
update pistas set sessao_id = md5('sessao|caso-aurelia')::uuid
where id = md5('pista|o-email-apagado')::uuid;

commit;
