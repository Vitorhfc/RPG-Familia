-- Etapa 6: Realtime.
-- Decisão documentada: as tabelas publicadas abaixo não contém conteúdo de caso.
--   fixacoes -> posições e quem fixou (o quadro é público na mesa)
--   notas    -> texto escrito pelos próprios jogadores
--   estado_jogo -> "vez de", limite e contadores de revisão
-- O conteúdo das pistas nunca viaja no Realtime. Quando revisao_pistas ou revisao_npcs mudam,
-- o cliente rebusca pelas RPCs (get_minhas_pistas / get_quadro), que resoltem o nível correto.
-- Assim um jogador não consegue sniffar pela conexão em tempo real qual pista foi liberada.

do $$
declare
  t text;
begin
  foreach t in array array['fixacoes', 'notas', 'estado_jogo'] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception
      when duplicate_object then null;
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: bucket público de mídias do caso.
-- Nomes de arquivo são UUIDs gerados no seed, então o caminho não é adivinhável.
-- A URL pública só é montada pelo front a partir do storage_path devolvido pelas RPCs,
-- que só entregam caminhos de níveis já liberados. Bucket privado exigiria URLs assinadas,
-- o que precisa de backend próprio (fora do escopo deste sistema).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midias', 'midias', true, null, null)
on conflict (id) do update
  set public = true;
