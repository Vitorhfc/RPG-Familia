-- Credencial do mestre. RODE POR ÚLTIMO no seed, ou sempre que quiser trocar a senha.
-- A senha padrão é "mestre". Troque em produção trocando a string abaixo (ou pela tela
-- Configurações > Trocar senha, que usa a mesma função bcrypt).

insert into credenciais_mestre (id, senha_hash, tentativas, bloqueado_ate, atualizado_em)
values (true, crypt('mestre', gen_salt('bf')), 0, null, now())
on conflict (id) do update
  set senha_hash = excluded.senha_hash,
      tentativas = 0,
      bloqueado_ate = null,
      atualizado_em = now();
