-- Etapa 3: autenticação do mestre e utilidades internas.
-- Todas as RPCs de mestre passam por interno.exigir_senha(), que também aplica o rate limit.

create or replace function interno.exigir_senha(p_senha text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_hash text;
  v_tentativas integer;
  v_bloqueio timestamptz;
  v_expirado boolean;
begin
  select senha_hash, tentativas, bloqueado_ate
    into v_hash, v_tentativas, v_bloqueio
  from credenciais_mestre
  where id;

  if v_hash is null then
    raise exception 'INTERNO: credencial do mestre nao configurada. Rode o seed de credenciais.'
      using errcode = 'P0001';
  end if;

  if v_bloqueio is not null and v_bloqueio > now() then
    raise exception 'BLOQUEADO: muitas tentativas de senha. Aguarde ate %.',
      to_char(v_bloqueio at time zone 'utc', 'HH24:MI')
      using errcode = '42900';
  end if;

  v_expirado := v_bloqueio is not null;

  if p_senha is not null and crypt(p_senha, v_hash) = v_hash then
    update credenciais_mestre
       set tentativas = 0, bloqueado_ate = null, atualizado_em = now()
     where id;
    insert into tentativas_senha_log (correto) values (true);
    return;
  end if;

  update credenciais_mestre
     set tentativas = case when v_expirado then 1 else v_tentativas + 1 end,
         bloqueado_ate = case
           when (case when v_expirado then 1 else v_tentativas + 1 end) >= 5
           then now() + interval '60 seconds'
           else null
         end,
         atualizado_em = now()
   where id;
  insert into tentativas_senha_log (correto) values (false);

  raise exception 'SENHA_INCORRETA: senha do mestre incorreta.' using errcode = '28000';
end;
$$;

revoke all on function interno.exigir_senha(text) from public, anon, authenticated;

-- Trava a origem do nível quando o seed ou uma liberação tentam usar nível inexistente.
create or replace function interno.exige_nivel_existente(p_pista uuid, p_nivel integer)
returns uuid
language plpgsql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_id uuid;
begin
  select pn.id into v_id from pista_niveis pn
   where pn.pista_id = p_pista and pn.nivel = p_nivel;
  if v_id is null then
    raise exception 'NIVEL_INEXISTENTE: esta pista nao tem nivel %.', p_nivel
      using errcode = '22023';
  end if;
  return v_id;
end;
$$;

revoke all on function interno.exige_nivel_existente(uuid, integer) from public, anon, authenticated;

-- Conteúdo resolvido de uma pista num nível dado, já sem o campo nível.
create or replace function interno.pista_publica(p_pista uuid, p_nivel integer, p_personagem uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', p.id,
    'slug', p.slug,
    'titulo', p.titulo,
    'tipo', p.tipo,
    'especialidade', es.nome,
    'texto', pn.texto,
    'midias', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'tipo', m.tipo, 'path', m.storage_path,
               'legenda', m.legenda, 'ordem', m.ordem) order by m.ordem), '[]'::jsonb)
      from pista_nivel_midias m
      where m.pista_nivel_id = pn.id
    ),
    'npcs', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', n.id, 'slug', n.slug, 'nome', n.nome,
               'foto_path', n.foto_path, 'resumo', n.resumo) order by n.nome), '[]'::jsonb)
      from pista_npcs jn
      join npcs n on n.id = jn.npc_id
      where jn.pista_id = p.id
    ),
    'nota', coalesce((select nt.texto from notas nt where nt.tipo = 'pista' and nt.ref_id = p.id), ''),
    'nota_atualizada_em', (select nt.atualizado_em from notas nt where nt.tipo = 'pista' and nt.ref_id = p.id),
    'fixacao_id', (
      select f.id from fixacoes f
      where f.personagem_id = p_personagem and f.tipo = 'pista' and f.ref_id = p.id
    )
  ))
  from pistas p
  join pista_niveis pn on pn.pista_id = p.id and pn.nivel = p_nivel
  left join especialidades es on es.id = p.especialidade_id
  where p.id = p_pista;
$$;

revoke all on function interno.pista_publica(uuid, integer, uuid) from public, anon, authenticated;
