# Conteúdo do caso (seed)

Pistas, NPCs, níveis e mídias **não são criados pelo mestre na interface**. Tudo é cadastrado aqui,
à mão, por você. Cada arquivo é **idempotente**: pode rodar no SQL Editor quantas vezes quiser — ele
substitui em vez de duplicar.

## Ordem de execução

```
00_sessoes.sql            os casos na mesa (rode por primeiro: pistas/NPCs apontam para eles)
01_especialidades.sql     áreas
02_personagens.sql        fichas dos detetives
npcs/10_*.sql             um arquivo por NPC
pistas/20_*.sql           um arquivo por pista
90_credenciais.sql        senha do mestre (rode por último, ou quando trocar a senha)
```

NPCs antes das pistas: os arquivos de pista referenciam NPCs pelo id derivado do slug.

Os números por faixa separam os casos: `20_*`/`21_*` e NPCs `10_*`/`11_*` são do **Caso Áurelia**;
`30_*`/`31_*` e `12_*` são do **Caso Cais**. Cada arquivo de pista/NPC termina com um
`update ... set sessao_id = md5('sessao|<slug>')` — é isso que decide a que caso o conteúdo pertence.

## Como os ids funcionam

Não existe id manual. Tudo é `md5('tipo|slug')::uuid`:

```sql
md5('sessao|caso-aurelia')::uuid                    -- um caso inteiro
md5('pista|o-email-apagado')::uuid                  -- a pista
md5('pista-nivel|o-email-apagado|3')::uuid          -- o nível 3 dela
md5('pista-midia|o-email-apagado|3|1')::uuid        -- a 1ª mídia do nível 3
md5('npc|iris-camargo')::uuid                       -- um NPC
md5('personagem|hacker')::uuid                      -- um detetive
```

Então **o slug é a identidade do registro**. Trocar o slug cria um caso novo e deixa o antigo para
trás; trocar só o título mantém a mesma pista.

## Cada arquivo de pista é a fonte da verdade

Um arquivo de pista termina com três blocos `delete`:

```sql
delete from pista_niveis ...      -- some nível que você tirou da lista
delete from pista_nivel_midias... -- some mídia que você tirou da lista
delete from pista_npcs ...        -- desliga um NPC que você tirou da lista
```

Eles só apagam registros **daquela pista**, comparando pelo id derivado. Ou seja: para apagar o nível
4 de uma pista, delete o bloco `insert` dele e o id correspondente dentro do `delete` — e rode o
arquivo. Nada de SQL solto.

## Níveis

`nivel` vai de 1 a 4 e **não precisa ser contínuo por obrigatoriedade**: uma pista pode ter só 1 e 2.
A calculadora do mestre nunca sugere nível que não existe na pista, e `liberar_pista` recusa nível
inexistente com `NIVEL_INEXISTENTE`.

O texto é literal, com quebras de linha preservadas (por isso o `$txt$ ... $txt$`). O sistema não
conhece nenhuma dinâmica especial de pista: quebra-cabeça, código e charada vivem dentro desse texto,
de uma mídia, ou na cabeça do mestre.

## Mídias

```sql
insert into pista_nivel_midias (id, pista_nivel_id, tipo, storage_path, legenda, ordem) values
  (md5('pista-midia|o-registro-do-porteiro|2|1')::uuid,
   md5('pista-nivel|o-registro-do-porteiro|2')::uuid,
   'imagem',
   'pistas/o-registro-do-porteiro/7c1f4a90-2b6e-4d58-9f31-8ae0c1b2d3e4.jpg',
   'Página do dia 3 de março', 1)
```

- `tipo`: `imagem`, `audio` ou `video`;
- `storage_path`: caminho **relativo** dentro do bucket `midias` (URL absoluta é recusada por
  gatilho);
- o arquivo precisa existir no Storage, senão o jogador vê uma imagem quebrada;
- nomeie com UUID para não ser adivinhável — é o que segura o bucket público.

## Para criar um caso novo

1. copie o bloco de `00_sessoes.sql` com um slug e uma `ordem` novos (e rode);
2. escreva os `npcs/NN_*.sql` e `pistas/3N_*.sql` do caso, cada um terminando com
   `update ... set sessao_id = md5('sessao|<seu-slug>')`;
3. rode os arquivos. O caso já aparece em **Mestre → Sessões**, mas continua fora de todas as outras
   telas até você clicar em "Colocar este caso na mesa".

## Testar rápido sem Supabase

Meio dá. `npm test` roda as telas contra um fake de Supabase em memória (`src/testing/rpg-fake.ts`) e
confere o que aparece — inclusive a regra de ouro de que jogador e quadro nunca veem número de nível,
e de que a troca de sessão do mestre chega na ficha. O que continua exigindo um projeto real é a
visibilidade em si: ela mora nas RPCs e no RLS, e o fake não executa SQL.
