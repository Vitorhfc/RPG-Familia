-- Etapa 4: RPCs do jogador e do quadro.
-- Todas devolvem conteúdo já resolvido no nível liberado e nunca devolvem o número do nível.

-- ---------------------------------------------------------------------------
-- NPCs que o personagem já encontrou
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
  where n.visivel_inicio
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
        );
$$;
revoke all on function interno.npcs_do_personagem(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Leituras
-- ---------------------------------------------------------------------------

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

-- Tela do NPC: pistas ligadas a ele que qualquer jogador já recebeu,
-- sempre no maior nível liberado a qualquer um.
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
    'nota', coalesce((select t.texto from notas t where t.tipo = 'npc' and t.ref_id = n.id), ''),
    'nota_atualizada_em', (select t.atualizado_em from notas t where t.tipo = 'npc' and t.ref_id = n.id),
    'pistas', (
      select coalesce(jsonb_agg(interno.pista_publica(m.pista_id, m.nivel, null) order by m.ordem) , '[]'::jsonb)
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
  where n.id = p_npc;
$$;

-- Quadro: cards fixados com conteúdo resolvido no nível de quem fixou.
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
  left join npcs n on f.tipo = 'npc' and n.id = f.ref_id
  where case f.tipo
          when 'pista' then l.nivel_atual is not null
          else n.id is not null
        end;
$$;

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
    'revisao_npcs', e.revisao_npcs
  )
  from estado_jogo e
  left join personagens p on p.id = e.vez_de_personagem_id
  where e.id;
$$;

-- ---------------------------------------------------------------------------
-- Escritas
-- ---------------------------------------------------------------------------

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
    if not exists (
      select 1 from liberacoes l
      where l.personagem_id = p_personagem and l.pista_id = p_ref_id
    ) then
      raise exception 'SEM_PERMISSAO: esta pista ainda nao foi liberada para este detetive.'
        using errcode = '42501';
    end if;
  elsif not exists (
          select 1
          from npcs n
          where n.id = p_ref_id
            and n.id in (select interno.npcs_do_personagem(p_personagem))
        ) then
    raise exception 'SEM_PERMISSAO: este detetive ainda nao encontrou este NPC.'
      using errcode = '42501';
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

create or replace function desfixar(p_fixacao uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, extensions
as $$
  delete from fixacoes where id = p_fixacao;
$$;

create or replace function mover_fixacao(p_fixacao uuid, p_x numeric, p_y numeric)
returns void
language sql
security definer
set search_path = pg_catalog, public, extensions
as $$
  update fixacoes set x = p_x, y = p_y where id = p_fixacao;
$$;

create or replace function salvar_nota(p_tipo text, p_ref_id uuid, p_texto text)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_em timestamptz;
begin
  if p_tipo not in ('pista', 'npc') then
    raise exception 'DADOS_INVALIDOS: tipo deve ser pista ou npc.' using errcode = '22023';
  end if;
  insert into notas (tipo, ref_id, texto, atualizado_em)
  values (p_tipo, p_ref_id, coalesce(p_texto, ''), now())
  on conflict (tipo, ref_id) do update
     set texto = excluded.texto, atualizado_em = excluded.atualizado_em
  returning atualizado_em into v_em;
  return v_em;
end;
$$;

create or replace function marcar_como_lida(p_personagem uuid, p_pista uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, extensions
as $$
  update liberacoes set lida = true
  where personagem_id = p_personagem and pista_id = p_pista and lida = false;
$$;

-- ---------------------------------------------------------------------------
-- Privilégios: chamáveis pelo cliente anônimo
-- ---------------------------------------------------------------------------

grant execute on function get_minhas_pistas(uuid) to anon, authenticated;
grant execute on function get_npcs_encontrados(uuid) to anon, authenticated;
grant execute on function get_npc(uuid) to anon, authenticated;
grant execute on function get_quadro() to anon, authenticated;
grant execute on function get_estado() to anon, authenticated;
grant execute on function fixar(uuid, text, uuid, numeric, numeric) to anon, authenticated;
grant execute on function desfixar(uuid) to anon, authenticated;
grant execute on function mover_fixacao(uuid, numeric, numeric) to anon, authenticated;
grant execute on function salvar_nota(text, uuid, text) to anon, authenticated;
grant execute on function marcar_como_lida(uuid, uuid) to anon, authenticated;
