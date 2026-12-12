-- Etapa 2: RLS e privilégios.
-- Modelo: nenhuma tabela tem escrita direta do cliente. Tudo passa pelas RPCs de jogador e mestre,
-- que são SECURITY DEFINER e rodam como o dono das tabelas (por isso atravessam o RLS).
-- O papel anon só consegue LER o que é estado compartilhado e o catálogo de personagens.

-- ---------------------------------------------------------------------------
-- 1. RLS em todas as tabelas
-- ---------------------------------------------------------------------------
alter table especialidades        enable row level security;
alter table personagens           enable row level security;
alter table pistas                enable row level security;
alter table pista_niveis          enable row level security;
alter table pista_nivel_midias    enable row level security;
alter table npcs                  enable row level security;
alter table pista_npcs            enable row level security;
alter table liberacoes            enable row level security;
alter table liberacoes_log        enable row level security;
alter table npc_liberacoes        enable row level security;
alter table fixacoes              enable row level security;
alter table notas                 enable row level security;
alter table estado_jogo           enable row level security;
alter table credenciais_mestre    enable row level security;
alter table tentativas_senha_log  enable row level security;

-- Dono da tabela também respeita RLS quando forçado; as RPCs rodam como postgres (dono),
-- então manteremos sem FORCE. Forçado aqui deixaria até o front travado por engano.

-- ---------------------------------------------------------------------------
-- 2. Nada de escrita direta pelo cliente, em nenhuma tabela
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Leitura pública (anon): personagens + estado compartilhado do quadro
-- ---------------------------------------------------------------------------
grant select on especialidades, personagens, fixacoes, notas, estado_jogo to anon, authenticated;

drop policy if exists "anon lê especialidades" on especialidades;
create policy "anon lê especialidades" on especialidades for select to anon, authenticated using (true);

drop policy if exists "anon lê personagens" on personagens;
create policy "anon lê personagens" on personagens for select to anon, authenticated using (true);

drop policy if exists "anon lê fixações" on fixacoes;
create policy "anon lê fixações" on fixacoes for select to anon, authenticated using (true);

drop policy if exists "anon lê notas" on notas;
create policy "anon lê notas" on notas for select to anon, authenticated using (true);

drop policy if exists "anon lê estado" on estado_jogo;
create policy "anon lê estado" on estado_jogo for select to anon, authenticated using (id);

-- Sem políticas de escrita: qualquer INSERT/UPDATE/DELETE direto pelo anon é recusado
-- pelo RLS e pelos privilégios revogados acima.

-- ---------------------------------------------------------------------------
-- 4. Conteúdo de caso: sem leitura direta. Só sai resolvido pelas RPCs.
-- ---------------------------------------------------------------------------
revoke all on pistas, pista_niveis, pista_nivel_midias, npcs, pista_npcs,
            liberacoes, liberacoes_log, npc_liberacoes,
            credenciais_mestre, tentativas_senha_log
  from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Funções internas nunca chamáveis pelo cliente
-- ---------------------------------------------------------------------------
revoke all on all functions in schema interno from public, anon, authenticated;
revoke all on schema interno from public, anon, authenticated;
