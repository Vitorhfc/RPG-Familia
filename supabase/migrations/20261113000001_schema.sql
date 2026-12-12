-- Etapa 1: tabelas do domínio.
-- Rodar no SQL Editor do Supabase como o dono do projeto (o editor já usa `postgres`).

create schema if not exists interno;

create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------------
-- Catálogo (conteúdo criado só por seed, nunca pela interface)
-- ------------------------------------------------------------------

create table if not exists especialidades (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique
);

create table if not exists personagens (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao_curta text not null default '',
  habilidade_especial_titulo text,
  habilidade_especial_texto text,
  especialidade_id uuid references especialidades (id) on delete set null,
  limite_fixacoes integer,
  ordem integer not null default 0
);

create table if not exists pistas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null,
  especialidade_id uuid references especialidades (id) on delete set null,
  tipo text not null default 'normal' check (tipo in ('normal', 'global')),
  ordem integer not null default 0
);

create table if not exists pista_niveis (
  id uuid primary key default gen_random_uuid(),
  pista_id uuid not null references pistas (id) on delete cascade,
  nivel integer not null check (nivel between 1 and 4),
  texto text not null default '',
  unique (pista_id, nivel)
);

create table if not exists pista_nivel_midias (
  id uuid primary key default gen_random_uuid(),
  pista_nivel_id uuid not null references pista_niveis (id) on delete cascade,
  tipo text not null check (tipo in ('imagem', 'audio', 'video')),
  storage_path text not null,
  legenda text not null default '',
  ordem integer not null default 0
);

create table if not exists npcs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null,
  foto_path text,
  resumo text not null default '',
  visivel_inicio boolean not null default false
);

create table if not exists pista_npcs (
  pista_id uuid not null references pistas (id) on delete cascade,
  npc_id uuid not null references npcs (id) on delete cascade,
  primary key (pista_id, npc_id)
);

-- ------------------------------------------------------------------
-- Estado dinâmico da partida
-- ------------------------------------------------------------------

create table if not exists liberacoes (
  personagem_id uuid not null references personagens (id) on delete cascade,
  pista_id uuid not null references pistas (id) on delete cascade,
  nivel_atual integer not null check (nivel_atual between 1 and 4),
  d20_anotado integer check (d20_anotado between 1 and 30),
  lida boolean not null default false,
  atualizado_em timestamptz not null default now(),
  primary key (personagem_id, pista_id)
);

create table if not exists liberacoes_log (
  id uuid primary key default gen_random_uuid(),
  personagem_id uuid not null references personagens (id) on delete cascade,
  pista_id uuid not null references pistas (id) on delete cascade,
  nivel integer not null,
  d20_anotado integer,
  origem text not null default 'manual' check (origem in ('manual', 'calculadora', 'rebaixado', 'removida')),
  criado_em timestamptz not null default now()
);
create index if not exists liberacoes_log_criado_em_idx on liberacoes_log (criado_em desc);

create table if not exists npc_liberacoes (
  id uuid primary key default gen_random_uuid(),
  npc_id uuid not null references npcs (id) on delete cascade,
  personagem_id uuid references personagens (id) on delete cascade,
  criado_em timestamptz not null default now()
);
-- personagem_id null = revelado para todos. unique não distingue null, então o índice usa coalesce.
create unique index if not exists npc_liberacoes_unico_idx
  on npc_liberacoes (npc_id, coalesce(personagem_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists fixacoes (
  id uuid primary key default gen_random_uuid(),
  personagem_id uuid not null references personagens (id) on delete cascade,
  tipo text not null check (tipo in ('pista', 'npc')),
  ref_id uuid not null,
  x numeric not null default 0,
  y numeric not null default 0,
  criado_em timestamptz not null default now(),
  unique (personagem_id, tipo, ref_id)
);
create index if not exists fixacoes_ref_idx on fixacoes (tipo, ref_id);

create table if not exists notas (
  tipo text not null check (tipo in ('pista', 'npc')),
  ref_id uuid not null,
  texto text not null default '',
  atualizado_em timestamptz not null default now(),
  primary key (tipo, ref_id)
);

-- Singleton: apenas linhas de estado, sem segredo nenhum. Leitura anon liberada para Realtime.
-- Os contadores de revisão existem para o Realtime avisar "recarregue pelas RPCs" sem
-- publicar conteúdo nem revelar para qual personagem ou em que nível something mudou.
create table if not exists estado_jogo (
  id boolean primary key default true check (id),
  vez_de_personagem_id uuid references personagens (id) on delete set null,
  limite_fixacoes_padrao integer not null default 3 check (limite_fixacoes_padrao between 0 and 20),
  revisao_pistas bigint not null default 0,
  revisao_npcs bigint not null default 0,
  revisao_notas bigint not null default 0,
  atualizado_em timestamptz not null default now()
);
insert into estado_jogo (id) values (true) on conflict (id) do nothing;

-- Senha do mestre separada de estado_jogo: estado_jogo é legível por anon para o Realtime,
-- o hash nunca pode aparecer ali.
create table if not exists credenciais_mestre (
  id boolean primary key default true check (id),
  senha_hash text not null,
  tentativas integer not null default 0,
  bloqueado_ate timestamptz,
  atualizado_em timestamptz not null default now()
);

create table if not exists tentativas_senha_log (
  id bigint generated always as identity primary key,
  correto boolean not null,
  criado_em timestamptz not null default now()
);

-- ------------------------------------------------------------------
-- Limite de fixações válido também no banco (não só no front)
-- ------------------------------------------------------------------

create or replace function interno.limite_fixacoes(p_personagem uuid)
returns integer
language sql
stable
set search_path = pg_catalog, public, extensions
as $$
  select coalesce(
    (select pr.limite_fixacoes from personagens pr where pr.id = p_personagem),
    (select e.limite_fixacoes_padrao from estado_jogo e where e.id),
    3
  );
$$;

create or replace function interno.checa_limite_fixacoes()
returns trigger
language plpgsql
set search_path = pg_catalog, public, extensions
as $$
declare
  v_total integer;
  v_limite integer;
begin
  if tg_op = 'INSERT' then
    v_limite := interno.limite_fixacoes(new.personagem_id);
    select count(*) into v_total
    from fixacoes f
    where f.personagem_id = new.personagem_id;
    if v_total >= v_limite then
      raise exception 'LIMITE_FIXACOES: este detetive já tem % fixação(ões) no quadro. Tire uma para fixar outra.', v_limite
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists fixacoes_limite on fixacoes;
create trigger fixacoes_limite
  before insert on fixacoes
  for each row execute function interno.checa_limite_fixacoes();

-- Mídia sempre dentro do bucket publico de mídias, com caminho não adivinhável.
create or replace function interno.checa_midia()
returns trigger
language plpgsql
set search_path = pg_catalog, public, extensions
as $$
begin
  if new.storage_path ~ '^https?://' then
    raise exception 'storage_path deve ser o caminho dentro do bucket, não uma URL absoluta.';
  end if;
  return new;
end;
$$;

drop trigger if exists pista_nivel_midias_caminho on pista_nivel_midias;
create trigger pista_nivel_midias_caminho
  before insert or update on pista_nivel_midias
  for each row execute function interno.checa_midia();
