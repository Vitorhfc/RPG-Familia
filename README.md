# Agência Íris — sistema web para o RPG de mesa investigativo

Sistema de apoio para uma partida **presencial** de investigação policial. Um mestre conduz, os
jogadores são detetives de uma mesma agência e resolvem **um caso** cooperando. O site **não narra,
não rola dados e não controla turnos** — os dados são físicos (d20 na mão). Ele guarda fichas, libera
pistas por nível, sustenta um quadro compartilhado na TV da mesa e ajuda o mestre com uma calculadora
de teste e uma página de regras.

## Stack

- **Angular 20** — standalone components, signals, rotas lazy, sem Nx.
- **Supabase** — Postgres, Realtime e Storage. **Não existe backend próprio.**
- **Sem contas de usuário**: o acesso do mestre é uma senha validada no banco; o jogador escolhe o
  personagem no dispositivo.

> Angular 20 e não 21 porque a CLI 21 exige Node ≥ 24.15 e esta máquina tem Node 24.14.
> Se você atualizar o Node, `ng update` sobe para a 21 sem mexer em nada aqui.

## Pré-requisitos

- Node 20.19+ / 22.12+ / 24.x e npm.
- Um projeto Supabase (free tier basta). Sem Docker e sem Supabase CLI: **todo o SQL é rodado
  manualmente no SQL Editor do painel**, que executa como o dono do banco (necessário porque as
  funções `security definer` dependem de serem donas das tabelas para atravessar o RLS).

## 1. Banco

Rode os arquivos de `supabase/migrations/` **na ordem**, um por vez, no SQL Editor
(Dashboard → SQL Editor → New query → colar → Run):

| # | Arquivo | O que faz |
|---|---------|-----------|
| 1 | `20261113000001_schema.sql` | tabelas, chaves, gatilhos de limite de fixação |
| 2 | `20261113000002_rls.sql` | RLS em todas as tabelas + privilégios |
| 3 | `20261113000003_rpc_internas.sql` | validação da senha do mestre + resolução de conteúdo |
| 4 | `20261113000004_rpc_jogador.sql` | RPCs do jogador e do quadro |
| 5 | `20261113000005_rpc_mestre.sql` | RPCs do mestre |
| 6 | `20261113000006_realtime_storage.sql` | publica as tabelas de estado no Realtime + cria o bucket `midias` |
| 7 | `20261113000007_sessoes.sql` | sessões de caso: tabelas `sessoes`, `sessao_id` em pistas/NPCs e refaz as RPCs filtrando pela sessão ativa |

Depois os seeds, também em ordem (veja `supabase/README.md` para como editar conteúdo):

```
supabase/seed/00_sessoes.sql              ← por primeiro: cria os casos (pistas/NPCs apontam para eles)
supabase/seed/01_especialidades.sql
supabase/seed/02_personagens.sql
supabase/seed/npcs/10_iris-camargo.sql
supabase/seed/npcs/11_otavio-brandt.sql
supabase/seed/npcs/12_selma-dorneles.sql
supabase/seed/pistas/20_carta-de-contratacao.sql
supabase/seed/pistas/20_o-email-apagado.sql
supabase/seed/pistas/21_o-registro-do-porteiro.sql
supabase/seed/pistas/30_ordem-de-carga.sql
supabase/seed/pistas/31_romaneio-assinado.sql
supabase/seed/90_credenciais.sql          ← por último: define a senha do mestre
```

Cada arquivo de pista/NPC termina fixando a sessão dele (`update ... set sessao_id = md5('sessao|<slug>')`):
`20_*`/`21_*` e NPCs `10_*`/`11_*` são do **Caso Áurelia**; `30_*`/`31_*` e `12_*` são do **Caso Cais**.

### Sessões de caso

O banco guarda mais de um caso ao mesmo tempo, mas **uma única sessão fica na mesa**:

- o mestre escolhe em **Mestre → Sessões** (`set_sessao_ativa`, com a senha);
- `estado_jogo.sessao_ativa_id` é o ponteiro, publicado no Realtime — jogador e quadro trocam de caso
  sozinhos, sem recarregar a página;
- `get_minhas_pistas`, `get_npcs_encontrados`, `get_quadro` e `get_npc` só devolvem conteúdo da sessão
  ativa, e `liberar_pista` / `fixar` / `revelar_npc` recusam cruzar de caso com `SESSAO_INATIVA`;
- nada é apagado na troca: as liberações, fixações e notas do outro caso continuam lá e voltam quando
  ele volta para a mesa. `resetar_jogo` limpa **só a sessão ativa**;
- `personagens` e `especialidades` são globais: os mesmos detetives jogam qualquer caso.

### Senha do mestre

`90_credenciais.sql` grava o hash bcrypt da senha `mestre`. Troque a string `crypt('mestre', ...)`
antes de usar com jogadores, ou troque depois em **Mestre → Configurações → Trocar senha** (que usa a
mesma função). O hash fica na tabela `credenciais_mestre`, **fora** de `estado_jogo`, porque
`estado_jogo` é legível por anon para alimentar o Realtime.

Cinco senhas erradas seguidas bloqueiam novas tentativas por 60 segundos (rate limit simples, direto
no banco).

### Mídias (imagens, áudio, vídeo de pista)

O bucket **`midias`** é público e criado pela migration 6. Não há upload pela interface: você sobe
pelo painel (Storage → `midias` → Upload) e o caminho vai para o arquivo de seed da pista.

1. Gere um nome não adivinhável para o arquivo — o padrão é
   `pistas/<slug-da-pista>/<uuid>.<ext>`;
2. suba em `midias/pistas/<slug>/...`;
3. declare a linha no bloco `pista_nivel_midias` do arquivo de seed da pista e rode o arquivo de novo.

O banco só devolve o `storage_path` através das RPCs, e só para níveis já liberados; o front monta a
URL pública a partir de `environment.supabaseUrl`. Um bucket privado exigiria URLs assinadas, o que
pede backend próprio — fora do escopo.

### Se uma tabela não responder

As leituras diretas são só `personagens`, `especialidades`, `fixacoes`, `notas` e `estado_jogo`. Se o
app reclamar de `personagens` (HTTP 404/403), confirme em **Settings → API → Data API** que essas
tabelas estão expostas — em alguns projetos a exposição automática está desligada.

## 2. Front

```bash
npm install
npm start          # http://localhost:4200
npm run build      # produção
npm test           # testes unitários (karma + chrome headless)
```

Edite **`src/environments/environment.ts`** com a URL do projeto e a *publishable/anon* key:

```ts
export const environment = {
  supabaseUrl: 'https://SEU-PROJETO.supabase.co',
  supabaseAnonKey: 'sb_publishable_...',
  supabaseMediaBucket: 'midias',
};
```

Nunca coloque a `service_role`/secret key aqui: este arquivo vai para o navegador. Sem esses valores o
app abre e mostra o aviso de ambiente não configurado.

## 3. Estrutura

```
src/app/
  core/        Supabase (cliente, RPC, Realtime, Storage URL), DadosService (todas as RPCs tipadas),
               sessão do dispositivo, erros, guard do mestre, regras puras da calculadora
  shared/      peças usadas por jogador, quadro e mestre: modal, mídia, nota, conteúdo de pista/NPC,
               botão de fixar e posições do quadro
  features/
    entrada/   tela inicial: jogador / mestre / quadro
    jogador/   pasta do detetive: pistas liberadas, pessoas, modal grande
    quadro/    quadro da mesa: arrastar, tempo real, tela cheia
    mestre/    liberação, calculadora, jogadores, NPCs, sessões, configurações, regras
src/testing/   fake de Supabase em memória usado pelos testes de tela
supabase/
  migrations/  schema, RLS, RPCs, realtime/storage, sessões
  seed/        casos, detetives, NPCs e pistas — um arquivo por coisa, idempotente
```

O tema é **noir/detetive** e vive inteiro em CSS variables no topo de
[src/styles.scss](file:///E:/Projeto/Jogo%20Rpg%20com%20a%20familia/src/styles.scss). Trocar a
identidade visual quando a história existir é um único bloco de variáveis — e a classe `modo-quadro`
é o que aumenta as fontes para leitura à distância na TV.

## 4. Estado do projeto

| Etapa | Descrição | Status |
|-------|-----------|--------|
| 1 | Estrutura Angular, rotas, tema, serviço Supabase | concluída |
| 2 | Migrations (tabelas, RLS, RPCs) + seed de exemplo | concluída (SQL escrito; validação depende de rodar no painel) |
| 3 | Fluxo de entrada: personagem, senha do mestre, atalho do quadro | concluída |
| 4 | Mestre: painel de liberação, jogadores, configurações, regras | concluída |
| 5 | Calculadora de teste com testes unitários | concluída (46 testes da regra pura) |
| 6 | Jogador: ficha, pistas, modal grande, NPCs, notas | concluída |
| 7 | Quadro: fixar com limite, arrastar, tempo real, tela cheia | concluída |
| 8 | Sessões de caso: migração, seed, tela do mestre, propagação para jogador e quadro | concluída |
| 9 | Acabamento: responsividade, erros, README, testes de tela | concluída (69 testes) |

O que ainda **depende de você**: rodar as 7 migrations e os seeds no painel e preencher
`src/environments/environment.ts`. Aí vale abrir as três telas juntas (mestre + jogador + quadro numa
TV) e conferir o fluxo de uma partida real — nada disso o teste automatizado cobre, porque ele não tem
o seu banco.

## 5. Decisões tomadas por conta do sistema

- **Nenhuma tela de jogador ou do quadro mostra nível.** As RPCs que o jogador consome devolvem só o
  texto do nível alcançado; o número do nível aparece apenas em `get_mestre_*`.
- **Realtime por contadores, não por eventos de conteúdo.** `fixacoes`, `notas` e `estado_jogo` são
  publicadas; `estado_jogo` carrega `revisao_pistas`/`revisao_npcs`. Quando um contador muda, o
  cliente rebusca pelas RPCs. Assim a conexão em tempo real não revela qual pista foi liberada, para
  quem, nem em que nível.
- **`senha_mestre_hash` saiu de `estado_jogo`** e foi para `credenciais_mestre` (motivo acima).
- **Sinais por personagem foram descartados** a favor dos contadores globais: um sinal
  `personagem_id`-por-`personagem_id` entregaria ao lado curioso informação sobre os colegas.
- **Sem backend, sem URLs assinadas**: bucket público com caminhos UUID (ver Mídias).
- **A escolha de sessão é uma ação de mestre, e só dela.** Não existe seletor de caso na ficha nem no
  quadro: eles leem `get_estado()`/as RPCs, que já filtram pela sessão ativa. Assim um jogador não
  consegue, por curiosidade, puxar texto de um caso que a mesa ainda não está jogando.
- **Senhas de teste não são registradas.** A calculadora só faz a conta e sugere; o único registro é o
  `d20_anotado` opcional que o mestre escolher guardar junto da liberação.

## 6. Dúvidas que ficaram em aberto

1. **Dois dispositivos no mesmo personagem** — o documento diz que o mestre resolve isso na mesa, então
   nada no sistema impede. Se quiser um aviso discreto ("este detetive já está em uso"), é uma
   presença no canal de Realtime do quadro, não uma trava de banco.
2. **Áudio/vídeo de pista**: assumi player nativo do navegador com o arquivo no bucket. Se houver
   vídeo grande, o melhor é hospedar fora e guardar a URL no seed (a migration aceita caminho absoluto?
   Não — hoje ela **recusa** URL absoluta em `storage_path`). Posso abrir uma exceção para URLs
   externas se você quiser usar YouTube/Vimeo.
3. **"Novidade" no card da pista**: implemento como um ponto neutro que some quando o jogador abre a
   pista. Se preferir nada além do texto novo aparecendo, é um sinal para tirar.
4. **Limite de fixações do Legista** está como `4` no seed só para exercitar o override por
   personagem; o padrão global é `3`.
"# RPG-Familia" 
