-- Etapa 7: SESSÕES DE CASO.
-- O mestre escolhe qual caso está em mesa; jogador, quadro e painel do mestre passam a enxergar
-- só o conteúdo dessa sessão. Fichas de detetive são globais (mesma mesa joga casos seguidos).
-- Rode depois das seis primeiras; este arquivo é re-rodável.

-- ---------------------------------------------------------------------------
-- 1. Tabela
-- ---------------------------------------------------------------------------

create table if not exists sessoes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null,
  descricao text not null default '',
  ordem integer not null default 0
);

insert into sessoes (id, slug, nome, descricao, ordem)
values (
  md5('sessao|caso-aurelia')::uuid,
  'caso-aurelia',
  'Caso Áurelia',
  'Conteúdo de exemplo das migrations anteriores.',
  10
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Conteúdo passa a pertencer a uma sessão
-- ---------------------------------------------------------------------------

alter table pistas add column if not exists sessao_id uuid;
alter table npcs   add column if not exists sessao_id uuid;

update pistas set sessao_id = md5('sessao|caso-aurelia')::uuid where sessao_id is null;
update npcs   set sessao_id = md5('sessao|caso-aurelia')::uuid where sessao_id is null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pistas_sessao_id_fkey') then
    alter table pistas add constraint pistas_sessao_id_fkey
      foreign key (sessao_id) references sessoes (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'npcs_sessao_id_fkey') then
    alter table npcs add constraint npcs_sessao_id_fkey
      foreign key (sessao_id) references sessoes (id) on delete cascade;
  end if;
end;
$$;

create index if not exists pistas_sessao_idx on pistas (sessao_id, ordem);
create index if not exists npcs_sessao_idx   on npcs (sessao_id, nome);

-- ---------------------------------------------------------------------------
-- 3. Sessão ativa (estado compartilhado, legível por anon para o Realtime)
-- ---------------------------------------------------------------------------

alter table estado_jogo add column if not exists sessao_ativa_id uuid references sessoes (id) on delete set null;
update estado_jogo set sessao_ativa_id = md5('sessao|caso-aurelia')::uuid where id and sessao_ativa_id is null;

alter table sessoes enable row level security;
grant select on sessoes to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on sessoes from anon, authenticated;

drop policy if exists "anon lê sessões" on sessoes;
create policy "anon lê sessões" on sessoes for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- 4. Utilitários de sessão
-- ---------------------------------------------------------------------------

create or replace function interno.sessao_ativa()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select e.sessao_ativa_id from estado_jogo e where e.id;
$$;
revoke all on function interno.sessao_ativa() from public, anon, authenticated;

-- Recusa mexer em conteúdo de caso que não está na mesa.
create or replace function interno.exige_sessao_ativa(p_sessao uuid, p_rotulo text)
returns void
language plpgsql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  if p_sessao is distinct from interno.sessao_ativa() then
    raise exception 'SESSAO_INATIVA: % pertence a outro caso. Troque a sessão ativa no painel antes de usar.', p_rotulo
      using errcode = '22023';
  end if;
end;
$$;
revoke all on function interno.exige_sessao_ativa(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. RPCs de sessão
-- ---------------------------------------------------------------------------

create or replace function get_sessoes()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', s.id,
      'slug', s.slug,
      'nome', s.nome,
      'descricao', s.descricao,
      'ordem', s.ordem,
      'ativa', s.id = interno.sessao_ativa(),
      'pistas', (select count(*) from pistas p where p.sessao_id = s.id),
      'npcs', (select count(*) from npcs n where n.sessao_id = s.id),
      'liberacoes', (
        select count(*)
        from liberacoes l
        join pistas p on p.id = l.pista_id
        where p.sessao_id = s.id
      )
    ) order by s.ordem, s.nome),
    '[]'::jsonb
  )
  from sessoes s;
$$;

create or replace function set_sessao_ativa(p_senha text, p_sessao uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  if not exists (select 1 from sessoes s where s.id = p_sessao) then
    raise exception 'DADOS_INVALIDOS: esta sessão de caso não existe.' using errcode = '22023';
  end if;
  update estado_jogo
     set sessao_ativa_id = p_sessao,
         vez_de_personagem_id = null,
         revisao_pistas = revisao_pistas + 1,
         revisao_npcs = revisao_npcs + 1,
         atualizado_em = now()
   where id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. RPCs do jogador redefinidas com filtro de sessão
-- ---------------------------------------------------------------------------

create or replace function interno.npcs_do_personagem(p_personagem uuid)
returns setof uuid
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select n.id
  from npcs n
  where n.sessao_id = interno.sessao_ativa()
    and (
      n.visivel_inicio
      or exists (
           select 1 from npc_liberacoes nl
           where nl.npc_id = n.id
             and (nl.personagem_id = p_personagem or nl.personagem_id is null)
         )
      or exists (
           select 1
           from pista_npcs jn
           join liberacoes l on l.pista_id = jn.pista_id
           where jn.npc_id = n.id
             and l.personagem_id = p_personagem
         )
    );
$$;
revoke all on function interno.npcs_do_personagem(uuid) from public, anon, authenticated;

create or replace function get_minhas_pistas(p_personagem uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select coalesce(
    jsonb_agg(
      jsonb_strip_nulls(jsonb_build_object(
        'pista', s.conteudo,
        'liberada_em', s.atualizado_em,
        'd20_anotado', s.d20_anotado,
        'novidade', s.novidade
      )) order by s.ordem, s.titulo
    ),
    '[]'::jsonb
  )
  from (
    select p.ordem,
           p.titulo,
           l.atualizado_em,
           l.d20_anotado,
           not l.lida as novidade,
           interno.pista_publica(l.pista_id, l.nivel_atual, p_personagem) as conteudo
    from liberacoes l
    join pistas p on p.id = l.pista_id
    where l.personagem_id = p_personagem
      and p.sessao_id = interno.sessao_ativa()
  ) s
  where s.conteudo is not null;
$$;

create or replace function get_npcs_encontrados(p_personagem uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', n.id,
      'slug', n.slug,
      'nome', n.nome,
      'foto_path', n.foto_path,
      'resumo', n.resumo,
      'nota', coalesce((select t.texto from notas t where t.tipo = 'npc' and t.ref_id = n.id), ''),
      'fixacao_id', (
        select f.id from fixacoes f
        where f.personagem_id = p_personagem and f.tipo = 'npc' and f.ref_id = n.id
      )
    ) order by n.nome),
    '[]'::jsonb
  )
  from npcs n
  where n.id in (select interno.npcs_do_personagem(p_personagem));
$$;

create or replace function get_npc(p_npc uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', n.id,
    'slug', n.slug,
    'nome', n.nome,
    'foto_path', n.foto_path,
    'resumo', n.resumo,
    'sessao', s.nome,
    'nota', coalesce((select t.texto from notas t where t.tipo = 'npc' and t.ref_id = n.id), ''),
    'nota_atualizada_em', (select t.atualizado_em from notas t where t.tipo = 'npc' and t.ref_id = n.id),
    'pistas', (
      select coalesce(jsonb_agg(interno.pista_publica(m.pista_id, m.nivel, null) order by m.ordem), '[]'::jsonb)
      from (
        select jn.pista_id, max(l.nivel_atual) as nivel, min(p.ordem) as ordem
        from pista_npcs jn
        join pistas p on p.id = jn.pista_id
        join liberacoes l on l.pista_id = jn.pista_id
        where jn.npc_id = p_npc
        group by jn.pista_id
      ) m
    )
  ))
  from npcs n
  join sessoes s on s.id = n.sessao_id
  where n.id = p_npc;
$$;

create or replace function get_quadro()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'fixacao_id', f.id,
      'tipo', f.tipo,
      'x', f.x,
      'y', f.y,
      'personagem_id', pr.id,
      'quem_fixou', pr.titulo,
      'conteudo', case f.tipo
        when 'pista' then interno.pista_publica(f.ref_id, l.nivel_atual, f.personagem_id)
        else jsonb_build_object(
          'id', n.id, 'slug', n.slug, 'nome', n.nome, 'foto_path', n.foto_path, 'resumo', n.resumo,
          'nota', coalesce((select t.texto from notas t where t.tipo = 'npc' and t.ref_id = n.id), '')
        )
      end
    ) order by f.criado_em),
    '[]'::jsonb
  )
  from fixacoes f
  join personagens pr on pr.id = f.personagem_id
  left join liberacoes l on f.tipo = 'pista' and l.personagem_id = f.personagem_id and l.pista_id = f.ref_id
  left join pistas p on f.tipo = 'pista' and p.id = f.ref_id
  left join npcs n on f.tipo = 'npc' and n.id = f.ref_id
  where case f.tipo
          when 'pista' then l.nivel_atual is not null and p.sessao_id = interno.sessao_ativa()
          else n.id is not null and n.sessao_id = interno.sessao_ativa()
        end;
$$;

-- Estado agora também responde qual caso está na mesa.
drop function if exists get_estado();
create or replace function get_estado()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select jsonb_build_object(
    'vez_de_personagem_id', e.vez_de_personagem_id,
    'vez_de', p.titulo,
    'limite_fixacoes_padrao', e.limite_fixacoes_padrao,
    'revisao_pistas', e.revisao_pistas,
    'revisao_npcs', e.revisao_npcs,
    'sessao_ativa_id', e.sessao_ativa_id,
    'sessao_atual', s.nome,
    'sessao_descricao', s.descricao
  )
  from estado_jogo e
  left join personagens p on p.id = e.vez_de_personagem_id
  left join sessoes s on s.id = e.sessao_ativa_id
  where e.id;
$$;

-- Fixar só aceita conteúdo do caso que está na mesa.
create or replace function fixar(
  p_personagem uuid,
  p_tipo text,
  p_ref_id uuid,
  p_x numeric default 0,
  p_y numeric default 0
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_id uuid;
begin
  if p_tipo not in ('pista', 'npc') then
    raise exception 'DADOS_INVALIDOS: tipo deve ser pista ou npc.' using errcode = '22023';
  end if;

  if p_tipo = 'pista' then
    perform interno.exige_sessao_ativa(
      (select pk.sessao_id from pistas pk where pk.id = p_ref_id), 'Esta pista');
    if not exists (
      select 1 from liberacoes l
      where l.personagem_id = p_personagem and l.pista_id = p_ref_id
    ) then
      raise exception 'SEM_PERMISSAO: esta pista ainda nao foi liberada para este detetive.'
        using errcode = '42501';
    end if;
  else
    perform interno.exige_sessao_ativa(
      (select nk.sessao_id from npcs nk where nk.id = p_ref_id), 'Este NPC');
    if not exists (
      select 1
      from npcs n
      where n.id = p_ref_id
        and n.id in (select interno.npcs_do_personagem(p_personagem))
    ) then
      raise exception 'SEM_PERMISSAO: este detetive ainda nao encontrou este NPC.'
        using errcode = '42501';
    end if;
  end if;

  insert into fixacoes (personagem_id, tipo, ref_id, x, y)
  values (p_personagem, p_tipo, p_ref_id, p_x, p_y)
  on conflict (personagem_id, tipo, ref_id) do update
     set x = excluded.x, y = excluded.y
  returning id into v_id;

  return v_id;
exception
  when check_violation then
    raise exception using errcode = '42501', message = sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RPCs do mestre restritas à sessão ativa
-- ---------------------------------------------------------------------------

create or replace function liberar_pista(
  p_senha text,
  p_pista uuid,
  p_personagens uuid[],
  p_nivel integer,
  p_d20 integer default null,
  p_origem text default 'manual'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_afetados uuid[];
  v_total integer;
begin
  perform interno.exigir_senha(p_senha);
  perform interno.exige_sessao_ativa(
    (select pk.sessao_id from pistas pk where pk.id = p_pista), 'Esta pista');
  perform interno.exige_nivel_existente(p_pista, p_nivel);

  select array_agg(pr.id) into v_afetados
  from personagens pr
  where p_personagens is null
     or coalesce(array_length(p_personagens, 1), 0) = 0
     or pr.id = any (p_personagens);

  if v_afetados is null then
    raise exception 'DADOS_INVALIDOS: nenhum detetive selecionado.' using errcode = '22023';
  end if;

  insert into liberacoes (personagem_id, pista_id, nivel_atual, d20_anotado, lida, atualizado_em)
  select unnest(v_afetados), p_pista, p_nivel, p_d20, false, now()
  on conflict (personagem_id, pista_id) do update
     set nivel_atual = greatest(liberacoes.nivel_atual, excluded.nivel_atual),
         d20_anotado = coalesce(excluded.d20_anotado, liberacoes.d20_anotado),
         lida = case when excluded.nivel_atual > liberacoes.nivel_atual then false else liberacoes.lida end,
         atualizado_em = case
           when excluded.nivel_atual > liberacoes.nivel_atual then now() else liberacoes.atualizado_em
         end;

  insert into liberacoes_log (personagem_id, pista_id, nivel, d20_anotado, origem)
  select unnest(v_afetados), p_pista, p_nivel, p_d20, p_origem;

  update estado_jogo set revisao_pistas = revisao_pistas + 1, atualizado_em = now() where id;

  select count(*) into v_total from unnest(v_afetados) as t(id);
  return jsonb_build_object('liberada_para', v_total, 'nivel', p_nivel);
end;
$$;

create or replace function ajustar_liberacao(
  p_senha text,
  p_personagem uuid,
  p_pista uuid,
  p_nivel integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  perform interno.exige_sessao_ativa(
    (select pk.sessao_id from pistas pk where pk.id = p_pista), 'Esta pista');

  if p_nivel is null or p_nivel = 0 then
    delete from liberacoes
     where personagem_id = p_personagem and pista_id = p_pista;
    insert into liberacoes_log (personagem_id, pista_id, nivel, origem)
    values (p_personagem, p_pista, 0, 'removida');
  else
    perform interno.exige_nivel_existente(p_pista, p_nivel);
    update liberacoes
       set nivel_atual = p_nivel, lida = false, atualizado_em = now()
     where personagem_id = p_personagem and pista_id = p_pista;
    if not found then
      raise exception 'DADOS_INVALIDOS: este detetive nao tem esta pista.' using errcode = 'P0002';
    end if;
    insert into liberacoes_log (personagem_id, pista_id, nivel, origem)
    values (p_personagem, p_pista, p_nivel, 'rebaixado');
  end if;

  update estado_jogo set revisao_pistas = revisao_pistas + 1, atualizado_em = now() where id;
end;
$$;

create or replace function revelar_npc(
  p_senha text,
  p_npc uuid,
  p_personagens uuid[]
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  perform interno.exige_sessao_ativa(
    (select nk.sessao_id from npcs nk where nk.id = p_npc), 'Este NPC');

  if p_personagens is null or coalesce(array_length(p_personagens, 1), 0) = 0 then
    insert into npc_liberacoes (npc_id, personagem_id)
    values (p_npc, null)
    on conflict do nothing;
  else
    insert into npc_liberacoes (npc_id, personagem_id)
    select p_npc, unnest(p_personagens)
    on conflict do nothing;
  end if;

  update estado_jogo set revisao_npcs = revisao_npcs + 1, atualizado_em = now() where id;
end;
$$;

drop function if exists get_mestre_catalogo(text);
create or replace function get_mestre_catalogo(p_senha text, p_sessao uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_alvo uuid;
  v_out jsonb;
begin
  perform interno.exigir_senha(p_senha);
  v_alvo := coalesce(p_sessao, interno.sessao_ativa());

  select jsonb_build_object(
    'sessao_id', v_alvo,
    'sessao_nome', (select s.nome from sessoes s where s.id = v_alvo),
    'sessao_ativa', v_alvo = interno.sessao_ativa(),
    'sessoes', (select get_sessoes()),
    'personagens', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', pr.id, 'titulo', pr.titulo, 'ordem', pr.ordem,
        'especialidade', es.nome, 'limite_fixacoes', pr.limite_fixacoes
      ) order by pr.ordem, pr.titulo), '[]'::jsonb)
      from personagens pr
      left join especialidades es on es.id = pr.especialidade_id
    ),
    'pistas', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'slug', p.slug, 'titulo', p.titulo, 'tipo', p.tipo, 'ordem', p.ordem,
        'especialidade', es.nome,
        'niveis', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'nivel', pn.nivel,
            'texto', pn.texto,
            'midias', (
              select coalesce(jsonb_agg(jsonb_build_object(
                'tipo', m.tipo, 'path', m.storage_path, 'legenda', m.legenda
              ) order by m.ordem), '[]'::jsonb)
              from pista_nivel_midias m where m.pista_nivel_id = pn.id
            )
          ) order by pn.nivel), '[]'::jsonb)
          from pista_niveis pn where pn.pista_id = p.id
        ),
        'npcs', (
          select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'nome', n.nome) order by n.nome), '[]'::jsonb)
          from pista_npcs jn join npcs n on n.id = jn.npc_id
          where jn.pista_id = p.id
        )
      ) order by p.ordem, p.titulo), '[]'::jsonb)
      from pistas p
      left join especialidades es on es.id = p.especialidade_id
      where p.sessao_id = v_alvo
    ),
    'npcs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', n.id, 'nome', n.nome, 'slug', n.slug, 'visivel_inicio', n.visivel_inicio,
        'revelados_para', (
          select coalesce(jsonb_agg(nl.personagem_id), '[]'::jsonb)
          from npc_liberacoes nl where nl.npc_id = n.id
        ),
        'para_todos', exists (
          select 1 from npc_liberacoes nl where nl.npc_id = n.id and nl.personagem_id is null
        )
      ) order by n.nome), '[]'::jsonb)
      from npcs n
      where n.sessao_id = v_alvo
    )
  ) into v_out;
  return v_out;
end;
$$;

create or replace function get_mestre_jogadores(p_senha text)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_out jsonb;
begin
  perform interno.exigir_senha(p_senha);
  select jsonb_build_object(
    'personagens', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', pr.id,
        'titulo', pr.titulo,
        'ordem', pr.ordem,
        'especialidade', es.nome,
        'limite_fixacoes', interno.limite_fixacoes(pr.id),
        'fixado_no_quadro', (
          select count(*) from fixacoes f where f.personagem_id = pr.id
        ),
        'pistas', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'pista_id', l.pista_id,
            'titulo', p.titulo,
            'tipo', p.tipo,
            'nivel_atual', l.nivel_atual,
            'niveis_existentes', (
              select coalesce(jsonb_agg(pn.nivel order by pn.nivel), '[]'::jsonb)
              from pista_niveis pn where pn.pista_id = p.id
            ),
            'd20_anotado', l.d20_anotado,
            'lida', l.lida,
            'atualizado_em', l.atualizado_em
          ) order by p.ordem, p.titulo), '[]'::jsonb)
          from liberacoes l
          join pistas p on p.id = l.pista_id
          where l.personagem_id = pr.id and p.sessao_id = interno.sessao_ativa()
        )
      ) order by pr.ordem, pr.titulo), '[]'::jsonb)
      from personagens pr
      left join especialidades es on es.id = pr.especialidade_id
    ),
    'estado', (select get_estado())
  ) into v_out;
  return v_out;
end;
$$;

create or replace function get_mestre_historico(p_senha text, p_limite integer default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_out jsonb;
begin
  perform interno.exigir_senha(p_senha);
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'personagem', pr.titulo,
    'pista', p.titulo,
    'nivel', g.nivel,
    'd20_anotado', g.d20_anotado,
    'origem', g.origem,
    'criado_em', g.criado_em
  ) order by g.criado_em desc), '[]'::jsonb) into v_out
  from (
    select * from liberacoes_log order by criado_em desc limit least(coalesce(p_limite, 100), 500)
  ) g
  join personagens pr on pr.id = g.personagem_id
  join pistas p on p.id = g.pista_id
  where p.sessao_id = interno.sessao_ativa();
  return v_out;
end;
$$;

-- Reset agora é por caso: apaga a dinâmica do caso ativo (ou do informado),
-- preservando o que já foi jogado nos outros casos.
drop function if exists resetar_jogo(text, text);

create or replace function resetar_jogo(p_senha text, p_confirmacao text, p_sessao uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_alvo uuid;
begin
  perform interno.exigir_senha(p_senha);
  if coalesce(p_confirmacao, '') <> 'RESETAR' then
    raise exception 'CONFIRMACAO: digite RESETAR para apagar a partida.' using errcode = 'P0001';
  end if;

  v_alvo := coalesce(p_sessao, interno.sessao_ativa());
  if v_alvo is null then
    raise exception 'DADOS_INVALIDOS: nenhuma sessão ativa para resetar.' using errcode = '22023';
  end if;

  delete from liberacoes l using pistas p
   where l.pista_id = p.id and p.sessao_id = v_alvo;
  delete from liberacoes_log g using pistas p
   where g.pista_id = p.id and p.sessao_id = v_alvo;
  delete from npc_liberacoes nl using npcs n
   where nl.npc_id = n.id and n.sessao_id = v_alvo;
  delete from fixacoes f
   where (f.tipo = 'pista' and exists (select 1 from pistas p where p.id = f.ref_id and p.sessao_id = v_alvo))
      or (f.tipo = 'npc'   and exists (select 1 from npcs  n where n.id = f.ref_id and n.sessao_id = v_alvo));
  delete from notas t
   where (t.tipo = 'pista' and exists (select 1 from pistas p where p.id = t.ref_id and p.sessao_id = v_alvo))
      or (t.tipo = 'npc'   and exists (select 1 from npcs  n where n.id = t.ref_id and n.sessao_id = v_alvo));

  update estado_jogo
     set vez_de_personagem_id = null,
         revisao_pistas = revisao_pistas + 1,
         revisao_npcs = revisao_npcs + 1,
         revisao_notas = revisao_notas + 1,
         atualizado_em = now()
   where id;

  return jsonb_build_object('sessao', v_alvo);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Privilégios
-- ---------------------------------------------------------------------------

grant execute on function get_sessoes() to anon, authenticated;
grant execute on function set_sessao_ativa(text, uuid) to anon, authenticated;
grant execute on function get_estado() to anon, authenticated;
grant execute on function get_minhas_pistas(uuid) to anon, authenticated;
grant execute on function get_npcs_encontrados(uuid) to anon, authenticated;
grant execute on function get_npc(uuid) to anon, authenticated;
grant execute on function get_quadro() to anon, authenticated;
grant execute on function fixar(uuid, text, uuid, numeric, numeric) to anon, authenticated;
grant execute on function liberar_pista(text, uuid, uuid[], integer, integer, text) to anon, authenticated;
grant execute on function ajustar_liberacao(text, uuid, uuid, integer) to anon, authenticated;
grant execute on function revelar_npc(text, uuid, uuid[]) to anon, authenticated;
grant execute on function get_mestre_catalogo(text, uuid) to anon, authenticated;
grant execute on function get_mestre_jogadores(text) to anon, authenticated;
grant execute on function get_mestre_historico(text, integer) to anon, authenticated;
grant execute on function resetar_jogo(text, text, uuid) to anon, authenticated;
