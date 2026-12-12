-- Especialidades (áreas). Uma linha por área; o nome é a chave usada pelos outros arquivos.

insert into especialidades (id, nome) values
  (md5('especialidade|informatica')::uuid, 'Informática'),
  (md5('especialidade|arquivos')::uuid, 'Arquivos'),
  (md5('especialidade|medicina-legal')::uuid, 'Medicina Legal')
on conflict (id) do update set nome = excluded.nome;

-- Se renomear uma área aqui, rode de novo os arquivos de personagens e de pistas
-- (eles fazem a ligação pelo nome).
