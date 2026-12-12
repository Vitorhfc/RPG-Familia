-- Etapa 5: RPCs do mestre. Todas exigem a senha e passam pelo rate limit de interno.exigir_senha.

-- ---------------------------------------------------------------------------
-- Liberações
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

-- ---------------------------------------------------------------------------
-- Consultas do mestre
-- ---------------------------------------------------------------------------

create or replace function get_mestre_catalogo(p_senha text)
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
          where l.personagem_id = pr.id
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
  join pistas p on p.id = g.pista_id;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- Configurações
-- ---------------------------------------------------------------------------

create or replace function validar_senha_mestre(p_senha text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  return get_estado();
end;
$$;

create or replace function set_vez_de(p_senha text, p_personagem uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  update estado_jogo
     set vez_de_personagem_id = p_personagem, atualizado_em = now()
   where id;
end;
$$;

create or replace function set_limite_fixacoes(p_senha text, p_valor integer)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  if p_valor is null or p_valor < 0 or p_valor > 20 then
    raise exception 'DADOS_INVALIDOS: o limite deve ser um numero entre 0 e 20.' using errcode = '22023';
  end if;
  update estado_jogo set limite_fixacoes_padrao = p_valor, atualizado_em = now() where id;
end;
$$;

create or replace function set_limite_por_personagem(
  p_senha text,
  p_personagem uuid,
  p_valor integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  if p_valor is not null and (p_valor < 0 or p_valor > 20) then
    raise exception 'DADOS_INVALIDOS: o limite deve ser um numero entre 0 e 20.' using errcode = '22023';
  end if;
  update personagens set limite_fixacoes = p_valor where id = p_personagem;
end;
$$;

create or replace function limpar_quadro(p_senha text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  delete from fixacoes;
  update estado_jogo set atualizado_em = now(), revisao_pistas = revisao_pistas + 1 where id;
end;
$$;

create or replace function resetar_jogo(p_senha text, p_confirmacao text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  if coalesce(p_confirmacao, '') <> 'RESETAR' then
    raise exception 'CONFIRMACAO: digite RESETAR para apagar a partida.' using errcode = 'P0001';
  end if;
  delete from liberacoes;
  delete from liberacoes_log;
  delete from npc_liberacoes;
  delete from fixacoes;
  delete from notas;
  update estado_jogo
     set vez_de_personagem_id = null,
         revisao_pistas = revisao_pistas + 1,
         revisao_npcs = revisao_npcs + 1,
         revisao_notas = revisao_notas + 1,
         atualizado_em = now()
   where id;
end;
$$;

create or replace function trocar_senha(p_senha text, p_nova_senha text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  perform interno.exigir_senha(p_senha);
  if p_nova_senha is null or length(trim(p_nova_senha)) < 4 then
    raise exception 'DADOS_INVALIDOS: a nova senha precisa ter pelo menos 4 caracteres.'
      using errcode = '22023';
  end if;
  update credenciais_mestre
     set senha_hash = crypt(p_nova_senha, gen_salt('bf')),
         tentativas = 0, bloqueado_ate = null, atualizado_em = now()
   where id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------

grant execute on function liberar_pista(text, uuid, uuid[], integer, integer, text) to anon, authenticated;
grant execute on function ajustar_liberacao(text, uuid, uuid, integer) to anon, authenticated;
grant execute on function revelar_npc(text, uuid, uuid[]) to anon, authenticated;
grant execute on function get_mestre_catalogo(text) to anon, authenticated;
grant execute on function get_mestre_jogadores(text) to anon, authenticated;
grant execute on function get_mestre_historico(text, integer) to anon, authenticated;
grant execute on function validar_senha_mestre(text) to anon, authenticated;
grant execute on function set_vez_de(text, uuid) to anon, authenticated;
grant execute on function set_limite_fixacoes(text, integer) to anon, authenticated;
grant execute on function set_limite_por_personagem(text, uuid, integer) to anon, authenticated;
grant execute on function limpar_quadro(text) to anon, authenticated;
grant execute on function resetar_jogo(text, text) to anon, authenticated;
grant execute on function trocar_senha(text, text) to anon, authenticated;
