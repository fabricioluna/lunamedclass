# Plano de Reestruturação — Luna MedClass

> **Documento de continuidade.** Registra auditoria, decisões e progresso da reestruturação
> iniciada em **2026-08-04**. Escrito para ser retomado do zero, sem contexto prévio de conversa.

---

## 📌 Como usar este documento

**Se você é o Claude retomando após um `/clear`:**

1. Leia este arquivo inteiro antes de agir — ele substitui o histórico da conversa.
2. Vá em **Status Atual** e identifique a etapa corrente.
3. As **Decisões Firmadas** já foram acordadas com o usuário. Não relitigue; se precisarem mudar, pergunte.
4. Marque `[x]` conforme concluir, e **atualize a seção Status Atual** antes do próximo `/clear`.
5. Regra de ouro do projeto: **nenhuma funcionalidade nova antes da Etapa 6.**

**Perfil do usuário:** Fabrício Luna, médico/educador. Constrói com apoio de IA, não é dev
profissional. Prefira explicações concretas (caminho de clique, o que colar onde) a jargão.
Sempre separe "o que só ele pode fazer" (consoles Firebase/Google Cloud/Vercel — não temos
acesso) de "o que o Claude faz" (código).

---

## 🎯 Contexto do Projeto

Portal acadêmico de medicina: simulados, estações OSCE, laboratório virtual, calculadoras,
quiz vocacional. Em uso por **turma piloto** (uso leve).

| Item | Valor |
|---|---|
| Stack | React 19 + Vite 6 + TypeScript 5.8 + Tailwind 3 + Firebase RTDB + Gemini |
| Deploy | Vercel · 1 serverless function: `api/chat.ts` |
| Tamanho | ~13.600 linhas TS/TSX em 54 arquivos |
| Projeto Firebase | `monitor-virtual-fms` |
| RTDB | `https://monitor-virtual-fms-default-rtdb.firebaseio.com` |
| **UID admin** | `BFrlESQGtYZaYnxwTCdlXIidqfO2` |

---

## 🚦 Status Atual

**➡️ HANDOFF (2026-08-07, fim de sessão): Etapas 0-5 concluídas, Etapa 4 100% completa, Etapa 6
iniciada (item 6.1 concluído, com 4 rodadas de refinamento).** Nenhuma pendência de segurança
conhecida em aberto. Commit `512db2c` (4º refinamento), **enviado a `origin/main`**.

**Resumo do que fechou nesta sessão** (detalhe completo em cada seção):
- **Etapa 4, item 4.3**: Simulado/OSCE/Laboratório viraram rotas reais (botão voltar do
  navegador funciona, F5 não perde mais a estação/simulação escolhida). Ver seção Etapa 4.
- **Decisão D9** (durante o 4.3): só **Simulado Teórico** conta resultado/nota por enquanto —
  Lab/OSCE (todos os modos) pararam de salvar, reversível numa constante só
  (`utils/resultsPolicy.ts`). Ver seção Etapa 4.
- **Bug corrigido**: questões migradas na Etapa 3 tinham `id` ausente (a migração usa o `id`
  original como ID do documento e remove o campo de dentro dos dados, de propósito) — quebrava
  a gravação parcial por questão e explicava um achado antigo nunca resolvido da Etapa 4. Fix
  em 3 services (`id: data.id ?? d.id` na leitura), sem precisar de backfill. Ver seção Etapa 4.
- **Etapa 6, item 6.1** (primeira funcionalidade nova do projeto): **Área + Subárea de
  Conhecimento** — dois eixos transversais independentes (ex. "Anatomia" + "Sistema Reprodutor
  Feminino"), cruzando disciplinas, **ambos opcionais**. `/simulators` virou navegação em 2
  níveis (tipo de simulador → tema). Passou por **4 rodadas** de refinamento na mesma sessão
  depois do usuário ver cada versão rodando: (1) 1 eixo obrigatório → 2 eixos opcionais; (2)
  `/simulators` virou direto o seletor de Área → corrigido pra escolher o tipo primeiro; (3)
  Simulado Teórico **saiu temporariamente da lista** de `/simulators` (fica só dentro de
  disciplina por enquanto — decisão do usuário, código intacto), 4 simuladores futuros reais
  (Prescrição/Exames/Propedêutica/Evolução) voltaram como "Em breve"; (4) — depois de ver
  produção no ar — os cards "disponíveis" de Lab/OSCE, que só levavam pra `/` (sem valor real),
  ganharam uma tela intermediária de verdade (`/simulators/:typeSlug`): escolher o tipo →
  escolher a disciplina que tem esse conteúdo → cair direto na lista já filtrada
  (`/disciplina/:id/lab?cat=X` ou `/osce/configurar/:mode`, rotas do item 4.3, reaproveitadas
  sem alteração). Laboratório virou 4 cards por categoria (Anatomia/Histologia/Farmacologia/
  Exames) em vez de 1 genérico. Único doc-par de `config/*` com leitura pública no Firestore
  (decisão consciente, D6-style, mantida do 2º refinamento). Ver seção Etapa 6 para o detalhe
  completo de cada rodada.

**➡️ Sessão de 2026-08-18: itens 6.2, 6.3, 6.4 e 6.5 planejados e aprovados pelo usuário** (ver
seção Etapa 6 e decisões D10/D11).

- **6.2 (brasão dos períodos)** — ✅ concluído (`9b4af0c`), **já aplicado em produção** pelo
  usuário via aba "Períodos" do admin.
- **6.3 (flashcards)** — ✅ concluído (`a1f512a`) e no ar, mas **parcialmente superado pelo 6.5**
  depois do teste em produção.
- **Correção de build (`deb2a85`)** — `tailwind.config.js` nunca escaneou `features/` nem
  `routes/`. Achado a partir do botão "Médio" que saía branco: `bg-amber-500` só existia em
  `features/lab/LabQuizView.tsx` e era descartado do CSS. ⚠️ **Vale varrer o app atrás de
  outras classes fantasma** — qualquer utilitário usado só dentro de `features/`/`routes/` e em
  nenhum arquivo escaneado esteve sumindo do build esse tempo todo.
- **6.5 (Lab vira Anki de verdade)** — ✅ concluído, aguardando teste do usuário em produção.
- **6.6 (retomar sessão de onde parou)** — ✅ concluído junto, mesmo dia.
- **6.7 (treino focado nas lâminas difíceis)** — ✅ concluído junto, mesmo dia.
- **6.11 (rules não publicadas + falha silenciosa)** — ✅ **resolvido em 2026-08-22**: o usuário publicou `firestore.rules` no console e confirmou que o progresso passou a persistir. O banner de erro visível fica como rede de proteção permanente.
- **6.12 (viés na ordem da fila)** — ✅ concluído em 2026-08-22, a partir da pergunta do usuário sobre o modo aleatório.
- **6.13 (trava de regressão do Tailwind)** — ✅ concluído em 2026-08-22.
- **6.4 (liberação via Security Rules)** — ⏹️ **encerrado sem executar**, decisão do usuário: a trava de interface basta por ora.

**➡️ Etapa 6 sem itens abertos em 2026-08-22.** Lab testado e aprovado pelo usuário em produção.
- **6.10 (fim do calendário: flashcards viram pilhas)** — ✅ concluído. Última peça baseada em tempo removida do modelo.
- **6.9 (sessão linear + memorizado = "Lembrei fácil")** — ✅ concluído, corrige o 6.5/6.7 depois do teste do usuário.
- **6.8 (liberação por unidade N1/N2 na aba "Acessos")** — ✅ concluído. O usuário apontou que a
  aba "Acessos" já resolvia quase tudo que o 6.4 planejava; só faltava a granularidade de
  unidade, que é o que este item entregou.
- **6.4 (liberação de conteúdo via Security Rules)** — ⏸️ **em grande parte superado pelo 6.8**.
  Só sobrou a parte de segurança (a trava atual é de UI, contornável via SDK). Reavaliar se
  vale o risco antes de executar.

Os 4 simuladores futuros (Prescrição/Exames/Propedêutica/Evolução) continuam na fila, sem
prioridade definida.

**Pendência antiga ainda aberta:** quando o Simulado Teórico voltar a ficar visível em
`/simulators`, falta o teste ao vivo com a conta admin real (criar Área(s)/Subárea(s), marcar
questões de disciplinas diferentes, confirmar que o filtro cruza disciplinas de verdade e salva
certo no dashboard).

**➡️ Sessão de 2026-09-15: Etapa 6, novo item — retomar Simulado Teórico entre dispositivos +
filtro/reset de questões já respondidas.** Código completo, `typecheck`/`lint` (22 problemas
pré-existentes, nenhum novo)/`test` (137/137)/`test:rules`/`build` todos verdes.

- **Achado pré-existente, corrigido de graça**: o modal "Simulado em Andamento" nunca funcionava
  — `QuizSetupView` usava a chave `discipline.id_unit`, mas `QuizView`/`InteractiveQuiz` usavam
  `discipline.title` normalizado. Unificado em `discipline.id_unit` em todo o fluxo.
- **Duas estruturas novas no Firestore**, mesmo padrão de isolamento por rota que
  `flashcardProgress` (item 6.6) já usa: `users/{uid}/quizAttempts/{disciplineId_unit}` (tentativa
  em andamento, sem expiração — diferente das 24h do Lab) e
  `users/{uid}/quizQuestionStatus/{disciplineId}` (último resultado por questão, escopo por
  disciplina — decisão do usuário via `AskUserQuestion`: erro mais recente sobrescreve acerto
  antigo). Serviço novo `services/quizProgressService.ts`, util puro
  `utils/quizAttempt.ts` (+ teste).
- `firestore.rules` ganhou os 2 `match` novos (`allow read, write: if isOwner(uid)`) +
  casos correspondentes em `scripts/test-firestore-rules.mjs` — todos passando no emulador.
- **Verificado com Playwright ad-hoc contra produção** (conta `qa.claude.quizprogress.*`,
  disciplina real `hm1`, banco "Sinais Vitais"): gerar simulado → responder → sair sem terminar
  → reabrir a tela de configuração, fluxo completo sem crash. Confirmado também o comportamento
  esperado: como as regras novas só existem no `firestore.rules` local (não publicadas no
  console ainda), toda leitura/escrita das 2 estruturas novas falha com
  `permission-denied` — e falha **graciosamente** (`console.error`, sem travar a tela nem afetar
  o fluxo de resultado existente em `quizResults`), então não há regressão em produção com o
  código atual no ar.
- **Pendência que só o usuário fecha**: publicar o `firestore.rules` atualizado no console do
  Firebase (mesma exigência de sempre, `npm run test:rules` já validado) — só depois disso a
  retomada entre dispositivos e o filtro/reset de questões já respondidas passam a funcionar de
  fato em produção; o resto do simulado continua funcionando normalmente enquanto isso não
  acontece.
- **Fora de escopo desta v1** (avisado ao usuário, sem objeção esperada): o fluxo de "Simulador
  por Área" (`/simulators/teorico`, hoje fora da lista principal) não ganhou retomada nem filtro
  — `QuizView` aceita `unit`/`userId` opcionais e cai no comportamento local de sempre quando
  ausentes, sem alteração nesse fluxo.

**➡️ Sessão de 2026-10-10: item 6.17 planejado e aprovado — estações OSCE da HM1/N1
(Biossegurança + Sinais Vitais) e melhorias no motor/cadastro de OSCE.** Nada executado ainda.
Ordem aprovada: **Fase 1** (cadastro + motor estático) → conteúdo estático → **Fase 2** (RPG de
técnica) → conteúdo RPG → **Fase 3** (opcional). Fonte única do conteúdo: os 2 roteiros da
disciplina (Biossegurança — Profª Ingrid Cordeiro; Sinais Vitais — Prof. Michel Melo). Ver
seção 6.17 na Etapa 6 para decisões, diagnóstico e especificação.

**➡️ Sessão de 2026-10-21: item 6.18 — peças 3D escaneadas no Lab (Fase 1).** No ar em produção
(merge `3f4656f`); `typecheck`/`lint` (22 pré-existentes, nenhum novo)/`test`
(380/380)/`test:rules`/`build` verdes. Upload como admin funcionou; a tela do aluno falhava por
CORS do bucket, configurado pelo usuário no Cloud Shell no mesmo dia (ver lição na seção 6.18).
Confirmado pelo usuário em 2026-10-22: peça abre como aluno no computador e no iPhone.

**➡️ Mesma sessão: item 6.19 — abertura do app mais rápida.** Pacote inicial 254,7 → 210,6 KB
gzip + arquivos do app em cache no navegador. Branch `perf/carregamento-inicial`, verificações
verdes. **No ar em 2026-10-22** (2ª visita ~0,8–0,9 s). Ver seção 6.19.

**➡️ Mesma sessão: item 6.20 — aluno troca de período sozinho.** Branch
`feat/aluno-troca-periodo`, verificações verdes. **Ordem de publicação: usuário publica o
`firestore.rules` no console ANTES do merge.** Ver seção 6.20. **Publicado em 2026-10-22** (regras publicadas pelo usuário antes do merge `bd0a7e3`).

**➡️ Mesma sessão: item 6.21 — editor 3D ganhou reta e marca-texto.** No ar em 2026-10-22
(merge `2e4ee8f`), verificações verdes. Ver seção 6.21.

**➡️ Mesma sessão: item 6.22 — várias marcas por questão + reta por arrasto.** Branch
`feat/editor-3d-varias-marcas` — **no ar em 2026-10-22** (merge `803647f`). Ver seção 6.22.

**➡️ Mesma sessão: item 6.23 — editor 3D no computador (zoom, espessura da linha, atalhos).**
**No ar em 2026-10-22** (merge `fc1cfb8`), verificações verdes. Ver seção 6.23.

**➡️ Mesma sessão: item 6.24 — Banco de Peças 3D.** **No ar em 2026-10-22**
(merge `8bfead2`, regras publicadas antes), verificações verdes. Ver seção 6.24.

**➡️ Sessão de 2026-11-26: item 6.25 — tipo da dica do Lab vira o título do card.** **No ar em
2026-11-26** (PR #17, merge `289f53d`), verificações verdes. Ver seção 6.25.

**Etapa 0 (Emergência) — ✅ CONCLUÍDA e implantada em produção em 2026-08-04**

Commit `1271a2c`, push para `origin/main`, deploy automático da Vercel confirmado no ar.
Verificado em produção (`lunamedclass.vercel.app`) pelo **conteúdo** da resposta, não só o
status HTTP — `vercel.json` tem um catch-all para `/index.html`, então uma rota removida
retorna **200 com o HTML da SPA**, não 404. Não confiar em status code sozinho para validar
remoção de rota/função neste projeto.

- `curl` anônimo no RTDB → `Permission denied` (vazamento fechado)
- `POST /api/chat` → resposta válida da IA, `modelUsed: gemini-2.5-flash` (chave nova ativa)
- Chave antiga revogada no Google Cloud; `VITE_GEMINI_API_KEY` não existe mais em lugar nenhum
- `/api/test` → devolve o HTML da SPA (função removida, não existe mais endpoint público
  drenando a cota Gemini)
- `/ai-test` → cai no app normal (rota removida)
- Vulnerabilidades npm: 18 (2 críticas) → 2 (as 2 restantes exigem major bump do
  `react-router-dom`, adiado para a Etapa 1)

✅ **Atualização de 2026-08-04 (sessão seguinte):** os 3 itens que ficaram pendentes (0.5, 0.8,
0.9) foram todos fechados. 0.5 confirmado pelo usuário (chave trocada). 0.8 corrigido via script
(`scripts/fix-admin-profile.mjs`, perfil com os 6 campos que persistem — `photoURL: null` é
removido pelo próprio RTDB). 0.9 investigado e **não é corrigível**: dos 8233 registros em
`quizResults`, 8216 não têm nem `userEmail` nem `userId` gravados (são de antes da instrumentação
existir) — não é um caso de "casar por e-mail", é ausência total do dado. Ver seção ETAPA 0 abaixo
para detalhes. 🔴 Pendência nova: a service account key usada nos dois scripts foi colada em
texto plano nesta conversa — recomendado revogá-la (ver nota de segurança na seção 0.9).

**Etapa 1 (Rede de proteção) — ✅ CONCLUÍDA, commitada e enviada em 2026-08-04.**

Commit `215d02d`, push para `origin/main`.

- `tailwind.config.js`: `content` deixou de varrer `node_modules` → build 3m37s → **17s**
- `tsconfig.json`: `strict: true` + `include` explícito → **0 erros** (o número de 13 na tabela de
  auditoria abaixo é da leitura pré-Etapa 0; algo no meio do caminho já corrigiu ou o comando ad
  hoc da auditoria não usava o mesmo `tsconfig`. Re-auditar em 2.7/2.8 se reaparecer)
- `package.json`: `typecheck` roda antes do `build`; scripts novos `lint`, `test`, `format`,
  `format:check`
- ESLint 9 (flat config, `eslint.config.js`) + Prettier (`.prettierrc.json`) +
  `eslint-plugin-react-hooks` — só as regras clássicas (`rules-of-hooks` erro,
  `exhaustive-deps` warn); as regras novas de React Compiler (`purity`,
  `set-state-in-effect`, `immutability`) do plugin v7 foram **deixadas de fora** de propósito,
  fora do escopo auditado
  - `npm run lint` hoje: **92 erros, 47 warnings** — batem com os 80 `any` e ~22 órfãos já
    conhecidos da auditoria (vira trabalho da Etapa 2, itens 2.7/2.8/2.10)
  - Prettier configurado mas **não aplicado** ao repo inteiro ainda (66 arquivos sem
    formatação padronizada) — rodar `npm run format` é decisão separada, para não poluir os
    commits isolados da Etapa 2 com diff de formatação
- `.github/workflows/ci.yml`: typecheck + lint + test + build em push/PR para `main`.
  **CI vai ficar vermelho** até a Etapa 2 (lint com 92 erros) — é o comportamento esperado, igual
  ao build local
- Vitest + Testing Library: `vite.config.ts` ganhou bloco `test` (jsdom), `vitest.setup.ts`
  carrega `@testing-library/jest-dom`. 2 testes de fumaça, 4 casos, todos passando:
  `utils/csvHelper.test.ts` (função pura) e `components/DisciplineCard.test.tsx` (render + clique)

🆕 **Achado novo durante 1.4** (fora do escopo desta etapa, registrado para a Etapa 2): hook
condicional em `views/OsceView.tsx:217` — o `useEffect` do timer vem depois de um `return`
antecipado (linha 209) quando `station.mode !== 'clinical'`, violando a regra de hooks. Ver
item **2.11** abaixo.

**Etapa 2 (Correção de erros) — ✅ CONCLUÍDA em 2026-08-04**, incluindo o item de limpeza de
`any` (2.12), ver nota abaixo.

- [x] 2.1, 2.3, 2.4 — race no cadastro, perda de protótipo do FirebaseUser, perfil congelado
  (commit `6b773a4`)
- [x] 2.2 — fluxo morto "Compartilhar Material" removido, não redirecionado (commit `b002a14`)
- [x] 2.5, 2.6 — listeners vazados fechados, `isLoading` ligado à chegada real dos dados
  (commit `f4807a8`)
- [x] 2.11 — hook condicional em `OsceView.tsx`, achado em 1.4 (commit `e2946b4`)
- [x] 2.7, 2.8 — checados, não reproduziram no código atual (nada a commitar)
- [x] 2.9 — `medicalEventsData.ts` removido (commit `acbc332`)
- [x] 2.10 — 28 imports/variáveis/parâmetros órfãos removidos (commit `3ac6444`)

🔴 **Incidente em produção causado pelo fix 2.5/2.6, corrigido no mesmo dia (commit
`6db9642`).** O fix original fazia `isLoading` esperar `periods` e `disciplines` responderem
antes de liberar o app — mas as Security Rules exigem `auth != null` para ler os dois, e um
visitante deslogado nunca recebe esse snapshot. Resultado: **a própria tela de login parou de
carregar em produção** (todo mundo, não só um caso de borda). Detectado durante o teste de
cadastro ponta a ponta desta sessão (Playwright headless contra o bundle publicado, comparado por
hash com o build local). Corrigido com callback de erro no `onValue` que também libera o
`isLoading`, caindo no fallback via `constants` já usado como estado inicial — mantém a correção
original (isLoading não é mais um timer cego) sem travar quando a leitura é negada por design.
Verificado local (Playwright) e em produção (bundle novo no ar, tela de login renderizando) antes
de seguir. **Lição:** depois de qualquer mudança em `useFirebaseData`/`DataContext`, testar a
carga como visitante deslogado, não só como usuário autenticado — é fácil esquecer que a tela de
login roda sem `auth`.

✅ **Cadastro testado ponta a ponta em produção**, com Playwright contra
`lunamedclass.vercel.app` (conta `qa.claude.etapa2.*@example.com`, senha só nesta sessão — pode
apagar em Firebase Console → Authentication → buscar pelo e-mail, e o nó correspondente em
`users/{uid}` no RTDB): cadastro → perfil completo com nome cheio (não truncado como no bug 0.8)
→ logout implícito → login de novo → `/dashboard` carregando com XP 0, sem erros de console. Foi
justamente esse teste que expôs o incidente do `isLoading` documentado acima.

🟢 **Decisão sobre os 79 `any`: adiado como item novo, não é bug — ver 2.12 abaixo.** Não estava
na lista original da Etapa 2 (é uma regra do ESLint que eu mesmo configurei na Etapa 1; os "13
erros de tipo" do `tsc --strict` citados no plano são outra coisa e não reproduziram — ver
2.7/2.8). Relaxar a regra pra `warn` só pra deixar o CI verde hoje seria maquiar o sinal sem
resolver nada. Também não faz sentido tipar 79 pontos agora, no fim de uma sessão já longa e após
um incidente em produção — é exatamente o tipo de mudança grande e espalhada que pede atenção
fresca, não continuação por inércia.

- [x] **2.12** Tipados os 79 usos de `no-explicit-any` — Firebase snapshots, respostas da API
  Gemini, payloads de formulário admin. `npx eslint .` confirma **zero** ocorrências de
  `@typescript-eslint/no-explicit-any` *(concluído em 2026-08-04, commits `dd62b01`, `71cc905`,
  `66136a0`, `ee51ea0` — um por bloco temático, ver detalhamento abaixo)*.

  🟡 **Restam 26 problemas de lint pré-existentes (9 erros, 17 warnings)** — `prefer-const`,
  `no-empty`, `no-unused-vars`, `no-useless-assignment`, `react-hooks/exhaustive-deps`,
  `react-refresh/only-export-components`. Confirmado via `git stash` que já existiam antes desta
  sessão (baseline: 89 erros/17 warnings; a diferença de ~80 erros é exatamente o volume de
  `no-explicit-any`, configurado como `error`). **Não bloqueiam a Etapa 3** — são dívida de lint
  fora do escopo do 2.12, não comportamento incorreto. Considerar um item novo se incomodarem o CI.

**Detalhamento do 2.12 (4 blocos, 1 commit cada, `tsc`+`build`+`vitest` verde após cada um):**
  1. **IA/Gemini** (`api/chat.ts`, `aiService.ts`, `OsceAIView`, `DynamicOsceView`, `OsceView`,
     `QuizView`, + `InteractiveQuiz.tsx` preemptivo) — 35 `any` + 3. Novos tipos compartilhados em
     `types.ts`: `PhaseRules`, `AIChatResponse`. Em `api/chat.ts`, o `modelOptions` é passado à SDK
     do Gemini via `as unknown as ModelParams` — a SDK declara `SchemaType` em minúsculo
     (`"object"`), mas o formato maiúsculo (`"OBJECT"`) é o que já roda em produção desde a Etapa 0
     (`modelUsed: gemini-2.5-flash` confirmado); o cast preserva esse comportamento sem esconder o
     motivo atrás de um `any` solto.
  2. **Admin** (`AdminView.tsx` + 7 componentes de `components/admin/`) — 29 `any`.
  3. **Camada de dados** (`useFirebaseData.ts`, `DataContext.tsx`) — 3 `any` → `AnalyticsResult[]`.
     Mudança só de tipo, sem tocar lógica — **não precisou reteste como visitante deslogado**
     (ver `incidente-isloading-anonimo-2026-08` na memória: aquele incidente veio de lógica de
     `isLoading`, não de anotação de tipo).
  4. **UI diversa** (`App.tsx`, `CareerQuiz`, `CalculatorsView`, `SummariesListView`,
     `StudentDashboardView`) — 9 `any`. Dois casts em `App.tsx` eram redundantes (tipos já batiam)
     e foram só removidos.

Regra observada em todo o item: nenhuma mudança de comportamento, só tipos — quando um `any`
escondia uma inconsistência real (ex: `err.message` em `catch` sem narrowing), o fix usa
`error instanceof Error` em vez de mudar o que a mensagem de erro mostra. Nenhum bug novo
encontrado (diferente do que aconteceu com 2.11 na Etapa 1).

**➡️ Próxima ação: iniciar a Etapa 3** (camada de dados — Firestore, ponto de não-retorno, fazer
backup do RTDB antes). Commits do 2.12 estão locais, **não enviados ao remoto** (`git push`
pendente, decisão do usuário). Inventário original do 2.12, tirado com `npx eslint . --format
json` em 2026-08-04, preservado abaixo como referência histórica:

```
13 views/DynamicOsceView.tsx     [11,16,62,80,117,131,151,184,285,299,300,424,456]
11 views/AdminView.tsx           [46,54,55,56,57,58,59,59,59,60,293]
 7 api/chat.ts                   [3,3,37,60,78,100,112]
 7 components/admin/AdminStats.tsx [133,166,177,178,345,426,464]
 6 services/aiService.ts         [10,30,60,84,183,212]
 4 components/admin/AdminOsce.tsx [70,87,102,126]
 4 views/QuizView.tsx            [28,81,119,170]
 3 App.tsx                       [118,495,658]
 3 components/InteractiveQuiz.tsx [10,35,68]
 3 components/admin/AdminAnalytics.tsx [9,59,118]
 3 views/OsceView.tsx            [10,65,109]
 2 views/CalculatorsView.tsx     [176,178]
 2 views/OsceAIView.tsx          [9,67]
 2 views/SummariesListView.tsx   [48,198]
 1 components/CareerQuiz.tsx     [33]
 1 components/admin/AdminLab.tsx [157]
 1 components/admin/AdminMaterials.tsx [222]
 1 components/admin/AdminQuestions.tsx [149]
 1 components/admin/AdminReferences.tsx [50]
 1 contexts/DataContext.tsx      [16]
 1 hooks/useFirebaseData.ts      [22]
 1 types.ts                      [204]
 1 views/StudentDashboardView.tsx [108]
TOTAL: 79, 23 arquivos
```

**Estratégia sugerida — 4 blocos temáticos, um ou mais commits por bloco (não um commit gigante):**

1. **IA/Gemini** (`api/chat.ts`, `services/aiService.ts`, `views/OsceAIView.tsx`,
   `views/DynamicOsceView.tsx`, `views/OsceView.tsx`, `views/QuizView.tsx` — 35 ocorrências, o
   maior bloco). Tipar a forma da resposta da API Gemini (`functionCalls()[].args`,
   `response.text()`) e o estado de fases dinâmicas do OSCE. É o bloco de maior risco real —
   esses `any` escondem contratos de dados que já causaram bug antes (ver 2.7/2.8: o padrão
   `let x = null` que vira "evolving any").
2. **Admin** (`views/AdminView.tsx`, `components/admin/*` — 29 ocorrências). Provavelmente
   `useState<any>` em formulários e parsing de CSV/import. Menor risco (só usado pelo admin
   único, não pelos alunos).
3. **Camada de dados** (`hooks/useFirebaseData.ts`, `contexts/DataContext.tsx`, `types.ts` — 3
   ocorrências, mas estrutural: `osceAnalytics: any[]`). Vale checar se não é redundante com a
   Etapa 3 (Firestore) antes de investir tempo tipando algo que a Etapa 3 vai substituir.
4. **UI diversa** (`App.tsx`, `CareerQuiz.tsx`, `InteractiveQuiz.tsx`, `CalculatorsView.tsx`,
   `SummariesListView.tsx`, `StudentDashboardView.tsx` — 12 ocorrências). Mais simples, bom
   aquecimento.

Regras de sempre: nenhuma mudança de comportamento, só tipos — se tipar revelar um bug real
(como o `react-hooks/rules-of-hooks` de 2.11), abrir item novo em vez de misturar no mesmo
commit. Rodar `npx tsc --noEmit && npm run lint && npm run build && npx vitest run` depois de
cada bloco. **Lição do incidente do `isLoading`:** qualquer coisa que toque
`hooks/useFirebaseData.ts` ou `contexts/DataContext.tsx` precisa ser testada como visitante
deslogado, não só autenticado (ver `incidente-isloading-anonimo-2026-08` na memória).

Depois do 2.12, seguir para a **Etapa 3** (camada de dados — Firestore, ponto de não-retorno,
fazer backup do RTDB antes).

---

## 🔒 Decisões Firmadas

| # | Decisão | Motivo |
|---|---|---|
| D1 | Ordem das etapas é por **risco**, não por conveniência | Acordado explicitamente com o usuário |
| D2 | **Nenhuma funcionalidade nova antes da Etapa 6** | Pedido explícito do usuário |
| D3 | Consolidar tudo no **Firestore**; RTDB é aposentado na Etapa 3 | Permite query filtrada por usuário no servidor — resolve o vazamento na raiz |
| D4 | Admin identificado por **UID escrito direto nas regras** (interino) | Custom Claims exigem Admin SDK; fica para a Etapa 3. Nó `/admins` foi descartado por atrito de UI no console |
| D5 | Campo `role` em `users/` é **decorativo** (só UI) | Regras do RTDB cascateiam: não dá para proteger um campo dentro de nó que o próprio dono escreve |
| D6 | `/survey` continua pública (write-only); `/survey-report` vira admin | Link aberto para a turma |
| D7 | Gabarito visível a aluno logado é **limitação aceita** | Quiz client-side sempre expõe resposta no DevTools; corrigir exige correção server-side (Etapa 6) |
| D8 | Fechar vazamento tem precedência sobre quebrar feature | LGPD > dashboard fora do ar numa turma piloto |
| D9 | Só **Simulado Teórico** conta resultado/nota "por enquanto" (`utils/resultsPolicy.ts`) | Decisão do usuário em 2026-08-06/07: Lab, OSCE (estático/RPG/IA) ficam de fora até a confiabilidade desses modos ser revisada — reversível numa constante só. **⚠️ Revista em 2026-08-18 (item 6.5): `laboratorio` volta a contar**, mas com 1 resultado por *sessão* de flashcards (não por lâmina). OSCE continua fora |
| D12 | **Não existe agendamento automático de estudo, e isso é definitivo** — nada puxa o aluno de volta ao baralho | Decisão do usuário em 2026-08-22: *"não precisa agendamento automático, cada um é responsável pelo seu desenvolvimento"*. Fecha a discussão aberta nos itens 6.10/6.13. **Não propor de novo** repetição espaçada por dias, por rodadas, notificação ou lembrete: é escolha pedagógica do dono do produto, não lacuna técnica. A iniciativa é 100% do aluno; o portal oferece as pilhas e a rodada focada, ele decide quando usar |
| D11 | Flashcards gravam **1 resultado por sessão** com o detalhe por lâmina em `details[]`, nunca 1 documento por lâmina | Decisão do usuário em 2026-08-18, depois de perguntar explicitamente sobre sobrecarga. `subscribeToMyResults` lê todos os `quizResults` do aluno sem limite: 1 doc por lâmina daria ~4.000 leituras por abertura do dashboard num semestre (cota grátis: 50.000/dia), além de afogar a média com "simulados de 1 questão". A granularidade por lâmina não se perde — vive no `details[]` e no estado SRS |
| D10 | Liberação de conteúdo = **gate central em `config/contentRelease` + `isPublished` denormalizado** em cada doc (item 6.4) | Decisão do usuário em 2026-08-18. Gate puro consultado por `get()` nas rules seria mais elegante, mas quebraria as leituras cross-disciplina do Simulado Teórico por Área (6.1): "rules não são filtros" — a query inteira falha se um único doc do resultado estiver bloqueado. O campo denormalizado é analisável em query; o gate central mantém a liberação em 1 clique por disciplina/unidade |

---

## 🚨 ETAPA 0 — Emergência

- [x] **0.1** Identificar UID admin → `BFrlESQGtYZaYnxwTCdlXIidqfO2`
- [x] **0.2** ~~Criar nó `/admins`~~ — **descartado** (ver D4)
- [x] **0.3** Publicar regras restritivas no RTDB *(feito 2026-08-04)*
- [x] **0.4** Corrigir `StudentDashboardView` — query filtrada no servidor *(precisa de deploy)*
- [x] **0.5** Revogar e reemitir chave Gemini *(confirmado pelo usuário em 2026-08-04 — chave trocada)*
- [x] **0.6** Higiene: `npm audit fix`, `dist/` limpo, `.gitignore` e `.env.example`
- [x] **0.7** Versionar `database.rules.json` + `database.rules.README.md`
- [x] **0.8** Corrigir perfil admin incompleto no banco *(aplicado em produção, 2026-08-04)*
- [x] **0.9** Investigar backfill `userEmail` → `userId` *(rodado em produção, 2026-08-04 — ver
  achado abaixo: não havia nada a corrigir)*

**✅ Etapa 0 — CONCLUÍDA em 2026-08-04.**

### O que foi feito no código (2026-08-04)

| Arquivo | Mudança |
|---|---|
| `views/StudentDashboardView.tsx` | query `orderByChild('userId').equalTo(uid)` + callback de erro |
| `views/AITestView.tsx` | **removido** — expunha a chave Gemini em rota pública |
| `api/test.ts` | **removido** — endpoint público sem auth que gastava cota Gemini a cada acesso |
| `App.tsx` | removidos a rota `/ai-test` e o lazy import |
| `.env` | `VITE_GEMINI_API_KEY` removida; `GEMINI_API_KEY` zerada aguardando a chave nova |
| `.env.example` | criado — documenta a regra "nunca prefixe segredo com `VITE_`" |
| `.gitignore` | `dist`, `scripts/serviceAccount.json`, exceção para `.env.example` |
| `database.rules.json` + `.README.md` | regras versionadas e documentadas |
| `scripts/backfill-userid.mjs` | backfill com dry-run |
| `package.json` | `@google/genai` removido (dependência não usada; puxava as vulnerabilidades) |

**Vulnerabilidades npm: 18 (2 críticas) → 2 (high).** As 2 restantes são do `react-router-dom`
e exigem major bump com breaking change → adiadas para a Etapa 1, quando houver CI e testes.

**Build após as mudanças:** typecheck ✅ · build ✅ (1m14s) · `grep AIzaSy dist/` devolve só a
chave pública do Firebase.

### 0.4 — Dashboard *(Claude faz)*

`views/StudentDashboardView.tsx:24` baixa a coleção inteira `quizResults`. As novas regras só
liberam leitura com query filtrada — logo, hoje recebe `permission_denied`.

```diff
+ import { query, orderByChild, equalTo } from 'firebase/database';
- const resultsRef = ref(db, 'quizResults');
- const unsubscribe = onValue(resultsRef, (snapshot) => {
+ const q = query(ref(db, 'quizResults'), orderByChild('userId'), equalTo(currentUser.uid));
+ const unsubscribe = onValue(q, (snapshot) => {
```

⚠️ Resultados antigos gravados sem `userId` somem do dashboard. Verificar volume; se relevante,
escrever script de backfill (`userEmail` → `userId`).

### 0.5 — Chave Gemini *(usuário faz)*

A chave `AIzaSyCMWkGr…` está em texto claro no bundle público. **Revogar, não apenas trocar** —
a antiga continua válida enquanto não for revogada.

1. [console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials) → projeto `monitor-virtual-fms`
2. Apagar a chave `AIzaSyCMWkGr…` (a IA do site para de funcionar — esperado)
3. Criar chave nova → Editar → Restringir a **Generative Language API**
4. Vercel → Settings → Environment Variables:
   - **apagar** `VITE_GEMINI_API_KEY` (é ela que vaza)
   - atualizar `GEMINI_API_KEY` com a chave nova

*(Claude, em paralelo:)*
- [ ] `rm views/AITestView.tsx`
- [ ] remover rota `/ai-test` (`App.tsx:685`) e lazy import (`App.tsx:29`)
- [ ] remover `VITE_GEMINI_API_KEY` de `.env` e `.env.local`

### 0.6 — Higiene *(Claude faz)*
```bash
npm audit fix          # 18 vulnerabilidades, 2 críticas
rm -rf dist            # bundle contém a chave antiga
echo "dist/" >> .gitignore
```

### 0.8 — Perfil admin quebrado *(✅ resolvido em 2026-08-04)*

O nó `users/BFrlESQGtYZaYnxwTCdlXIidqfO2` tinha **só** `role` e `lastLogin`. Era a race condition
do item **2.1** materializada em produção — evidência de que aquele bug era real, não teórico
(já corrigido em código desde o commit `6b773a4`, então não deve reincidir).

Resolvido com `scripts/fix-admin-profile.mjs` (dry-run + `--apply`, idempotente). Perfil
confirmado completo após a execução:
```json
{
  "createdAt": "2026-07-19T15:14:22.561Z",
  "displayName": "Fabrício Luna",
  "email": "fabricioluna@gmail.com",
  "lastLogin": "2026-07-19T15:14:22.561Z",
  "role": "admin",
  "uid": "BFrlESQGtYZaYnxwTCdlXIidqfO2"
}
```
`photoURL` não aparece: o RTDB trata `null` em `set`/`update` como "remover a chave", não "gravar
null" — isso vale para qualquer perfil (alunos incluídos) e é inofensivo aqui, já que nada lê
`photoURL` deste nó (o `Header` usa o Firebase Auth diretamente).

### 0.9 — Backfill `userEmail` → `userId` *(✅ investigado em 2026-08-04 — nada a corrigir)*

A hipótese original era "resultados antigos têm `userEmail` mas não `userId`". O dry-run de
`scripts/backfill-userid.mjs` contra o banco de produção mostrou outra coisa: dos 8233 registros
em `quizResults`, só 17 têm `userId` — e **nenhum dos outros 8216 tem `userEmail` para casar por
e-mail**. Amostra confirmou: registros de antes de ~19-26/07/2026 não gravam nenhum identificador
de aluno (nem e-mail, nem uid); só passaram a vir com os dois campos juntos a partir de então.

Não é um bug corrigível por script — é dado histórico de antes da instrumentação existir.
`0 corrigíveis` no relatório. Esses ~8216 registros seguem invisíveis no dashboard do aluno e
**não há como recuperá-los** (a informação de autoria nunca foi gravada). Se isso incomodar,
a única opção seria comunicar à turma que o histórico anterior a essa data não é resgatável —
decisão do usuário, não uma pendência técnica.

🔴 **Nota de segurança sobre a chave de serviço usada em 0.8/0.9:** o usuário colou o conteúdo
da service account key (`firebase-adminsdk-fbsvc@monitor-virtual-fms`, key id
`cd829135ab8da1c63a26bf665a81f9efba8792b3`) diretamente na conversa para viabilizar os dois
scripts. O arquivo foi salvo só localmente em `scripts/serviceAccount.json` (gitignored,
confirmado antes de escrever) e **apagado ao final desta sessão** — nunca foi commitado. Mesmo
assim, essa chave dá acesso de admin ao RTDB inteiro e ficou em texto plano no histórico da
conversa, que é um canal diferente (e potencialmente mais persistente) do que um commit git.
**Recomendação: revogar essa chave específica** em
[console.cloud.google.com → IAM e admin → Contas de serviço](https://console.cloud.google.com/iam-admin/serviceaccounts)
→ `firebase-adminsdk-fbsvc@monitor-virtual-fms` → aba Chaves → apagar a chave com esse ID — e
gerar uma nova só quando precisar rodar outro script administrativo. Ainda não feito nesta
sessão; decisão e ação são do usuário.

### ✅ Aceite da Etapa 0
- [x] `curl "https://monitor-virtual-fms-default-rtdb.firebaseio.com/.json?shallow=true"` → `Permission denied`
- [ ] `grep -r "AIzaSy" dist/` → só a chave do Firebase (essa é pública por design)
- [ ] Login, dashboard e painel admin funcionando
- [ ] Aluno logado não lê `quizResults` de outro aluno

---

## 🛡️ ETAPA 1 — Rede de proteção *(~2 dias)*

Nenhuma lógica muda. Só ferramental. **1.2 e 1.3 vão quebrar o build de propósito** — é o
objetivo; a Etapa 2 conserta. Se precisar publicar algo urgente no meio, `strict: false` por um commit.

- [x] **1.1** `tailwind.config.js`: `content` hoje é `"./**/*.{js,ts,jsx,tsx}"` e varre `node_modules` → build de **3m37s**. Trocar por lista explícita de pastas. *Aceite: build < 20s* → **17s**
- [x] **1.2** `tsconfig.json`: adicionar `include` explícito + `"strict": true`
- [x] **1.3** `package.json`: `"typecheck": "tsc --noEmit"` e `"build": "npm run typecheck && vite build"` *(hoje o build não checa tipos)*
- [x] **1.4** ESLint + Prettier + `eslint-plugin-react-hooks`
- [x] **1.5** GitHub Actions: typecheck + lint + build em push/PR *(não existe `.github/`)*
- [x] **1.6** Vitest + Testing Library + 2 testes de fumaça

---

## 🐛 ETAPA 2 — Correção de erros *(~3 dias)*

Um commit isolado por item, com teste quando cabível.

**Bugs de comportamento**
- [x] **2.1** Race no cadastro — `contexts/AuthContext.tsx:49-69`. O `set(lastLogin)` da linha 69 corre em paralelo com a leitura `onlyOnce` do perfil; se gravar primeiro, o listener vê nó "existente" e nunca cria o perfil completo. **Confirmado em produção** (ver 0.8). Serializar: ler → criar se ausente → só então gravar `lastLogin`. *(commit `6b773a4`, junto com 2.3 e 2.4)*
- [x] **2.2** Fluxo "Compartilhar Material" nunca funcionou. Investigando: não era só desalinhamento RTDB/Firestore — `SummariesListView` já lê/grava `materials` no Firestore sozinha via formulário inline; o passo `ShareMaterialView`/RTDB `summaries` era **inalcançável** (a prop `onShareClick` que levaria a ele nunca era chamada). Removido o caminho morto em vez de redirecioná-lo. *(commit `b002a14`)*
- [x] **2.3** `{...user} as FirebaseUser` — `AuthContext.tsx:106` descarta métodos do protótipo (`getIdToken`). Usar `auth.currentUser`. *(commit `6b773a4`)*
- [x] **2.4** Perfil congelado — `AuthContext.tsx:67` usa `{ onlyOnce: true }`; aprovação de período só aparecia após recarregar. Trocado por listener vivo **com cleanup**; `lastLogin` só grava uma vez por sessão para não realimentar o próprio listener. *(commit `6b773a4`)*
- [x] **2.5** 4 listeners `onValue` vazados — `hooks/useFirebaseData.ts:31-84`; o cleanup só limpava o `setTimeout`. Cada `onValue` agora guarda seu unsubscribe. *(commit `f4807a8`, junto com 2.6)*
- [x] **2.6** `isLoading` fictício — `hooks/useFirebaseData.ts:87` usava `setTimeout(500)` fixo. Agora só cai depois que `periods` e `disciplines` entregam o primeiro snapshot. *(commit `f4807a8`)*
- [x] **2.11** Hook condicional — `views/OsceView.tsx:217`. O `useEffect` do timer vinha depois de um `return` antecipado (linha 209), violando `react-hooks/rules-of-hooks` (achado em 1.4). Movido para antes do `return` condicional. *(commit `e2946b4`)*

**Erros de tipo** (13, revelados por 1.2 — **não reproduziram**)
- [x] **2.7** `api/chat.ts:98` e `views/OsceAIView.tsx:123` — checado: `tsc --noEmit` não acusa erro nesses pontos hoje (padrão `let x = null` vira "evolving any" no TS moderno, não erro de tipo). Nada a corrigir.
- [x] **2.8** `components/admin/AdminLab.tsx` — checado: não existe mais nenhum `useState([])`; os 7 `useState` do arquivo já têm tipo primitivo/explícito. Nada a corrigir. *(Ver nota em Status Atual: os 13 erros da auditoria original não reproduzem no código atual)*

**Limpeza**
- [x] **2.9** `rm medicalEventsData.ts` — código morto, duplica `MEDICAL_EVENTS_2026` de `constants.tsx`. *(commit `acbc332`)*
- [x] **2.10** 28 imports/variáveis/parâmetros órfãos (o número cresceu de ~22 para 28 desde a
  auditoria original, provavelmente pelas mudanças de 0.4 e 2.2) → `npx tsc --noEmit
  --noUnusedLocals --noUnusedParameters` agora volta limpo. Duas cadeias de prop morta
  (AdminStats↔AdminView, DisciplineView/MedicalEventsView↔App.tsx) removidas de ponta a ponta.
  *(commit `3ac6444`)*

**Aceite:** build verde com `strict: true` ✅ · zero `no-explicit-any` ✅ *(item 2.12, concluído
2026-08-04)* · cadastro testado ponta a ponta ✅ *(Playwright em produção, ver Status Atual)*

---

## 🏗️ ETAPA 3 — Camada de dados *(~1 semana)*

Maior ganho estrutural. **Ponto de não-retorno: faz backup antes.**

✅ **Backup feito em 2026-08-05** via `scripts/backup-rtdb.mjs` (o "Exportar JSON" do console não
foi encontrado na UI — o script resolve a mesma coisa, só leitura, sem tocar produção).
`backups/rtdb-backup-2026-08-05T00-29-59-890Z.json` — 5.70 MB, local, fora do git
(`.gitignore`). Contagem por coleção bate com o esperado (`quizResults`: 8233, mesmo número do
dry-run do item 0.9). **Não apagar esse arquivo até confirmar que a migração para Firestore
funcionou.**

🔴 A mesma service account key dos itens 0.8/0.9 foi reaproveitada aqui (o usuário pediu para não
gerar outra) — ainda **não revogada**. Ver nota de segurança na seção 0.9 acima; recomendação
segue de pé.

- [x] **3.1** Modelar Firestore *(feito em 2026-08-05 — `firestore.rules` + `firestore.rules.README.md`)*:
  ```
  users/{uid}                                perfil
  quizResults/{id}                           filtrado por where(userId==uid)
  questions/{id}  osceStations/{id}  labSimulations/{id}
  materials/{id}                             já estava no Firestore
  periodRequests/{id}  surveys/{id}  osceAnalytics/{id}
  config/{periods|disciplines|featureFlags}  docs únicos: 1 leitura em vez de N
  ```
  `discipline_config` (cascata do RTDB) foi eliminado — os overrides (themes/references/
  status/lockedFeatures) agora vivem direto dentro de cada disciplina em `config/disciplines`.
- [x] **3.2** Custom Claims para admin *(decisão registrada: **script local**
  `scripts/set-admin-claim.mjs`, não Cloud Function — projeto não tinha Firebase CLI/plano
  Blaze configurado e só existe 1 admin; ver pergunta respondida pelo usuário em 2026-08-05)*.
  `firestore.rules` já usa `request.auth.token.admin`; UID hardcoded (D4) fica só nas regras
  do RTDB antigo (aposentadas quando o RTDB for desligado).
- [x] **3.3** Camada `services/` por domínio: `authService`, `configService`, `questionsService`,
  `osceService`, `labService`, `materialsService`, `resultsService`, `surveyService`,
  `adminService`, `storageService`.
  > **Regra inegociável cumprida:** `grep -r "from '.*firebase'" views/ components/` retorna vazio.
- [x] **3.4** Queries filtradas no servidor — `quizResults` via `where('userId','==',uid)`,
  `materials` via `where('disciplineId'..).where('unit'..)`, `periodRequests` só admin lê.
- [x] **3.5** Hooks por domínio: `hooks/useAppConfig.ts` substituiu `hooks/useFirebaseData.ts`
  (deletado) — `contexts/DataContext` continua existindo (é dado estrutural cross-cutting, não
  um domínio isolado) mas agora só promete o que de fato entrega (`periods`, `disciplines`,
  `featureFlags`, `isLoading`, `isOnline` — os campos mortos `questions`/`quizResults`/etc. que
  sempre devolviam `[]` foram removidos do contrato). Domínios de dados (perguntas, resultados,
  OSCE, lab, materiais) são buscados direto pelos services nas views que precisam, sob demanda.
- [x] **3.6** Senha `fmst8` removida dos 5 arquivos que a usavam (`AdminView`, `AdminLab`,
  `AdminMaterials`, `AdminOsce`, `AdminQuestions`). Autoridade real: Security Rule com Custom
  Claim; os `prompt()` de senha viraram `confirm()`/double-check de UX.
- [x] **3.7** `scripts/migrate-rtdb-to-firestore.mjs` — idempotente (reaproveita os IDs do
  RTDB como ID do doc no Firestore), dry-run por padrão. **Escrito mas NÃO executado** —
  decisão do usuário em 2026-08-05: avançar por todo o código da Etapa 3 nesta sessão, mas
  só rodar a migração contra produção depois de revisão.

✅ **Verificado nesta sessão:** `npx tsc --noEmit` limpo · `npm run build` ok · `npx vitest run`
4/4 · lint sem regressão (26→22 problemas, todos pré-existentes, nenhum novo) · smoke test
Playwright como visitante deslogado contra `localhost:3000` — tela de login renderiza sem
travar, zero erros de console (mesma classe de incidente do `isLoading` na Etapa 2, não
reproduziu aqui).

✅ **Item "teste no emulador" do Aceite, fechado nesta madrugada:** `firebase.json` +
`.firebaserc` (project id `demo-luna-medclass`, 100% offline, sem tocar produção) +
`scripts/test-firestore-rules.mjs` — 15 cenários rodados de verdade contra o Firestore
Emulator local (Java 21 + `firebase-tools` via `npx`, nada instalado permanentemente):
isolamento aluno A / aluno B em `quizResults` e `users`, `config/*` só-admin-escreve,
`materials` (create aluno / update+delete só admin — o fix de segurança desta sessão),
custom claim `admin` funcionando. **15/15 passaram.** Isso valida a LÓGICA das regras
independente do que está publicado hoje em produção — reduz bastante o risco do passo 1
abaixo, mas não substitui: o emulador roda as regras do arquivo local, não sabe o que está
no console agora. Rodar de novo: `npx firebase-tools emulators:exec --only firestore "node
scripts/test-firestore-rules.mjs"` (baixa e roda o emulador sozinho, não precisa de nada
rodando em background depois).

🔴 **Pendências antes deste código valer em produção (ação do usuário):**
1. Publicar `firestore.rules` no Firebase Console → Firestore Database → Regras (as regras
   atuais do Firestore em produção nunca foram versionadas — eram o que estivesse configurado
   manualmente no console; não se sabe se eram restritivas ou abertas).
2. Rodar `node scripts/set-admin-claim.mjs --apply` (precisa da `scripts/serviceAccount.json`
   — apagada ao fim da sessão anterior, precisa gerar de novo ou reaproveitar se ainda existir).
3. Decidir quando rodar `node scripts/migrate-rtdb-to-firestore.mjs --apply` contra produção
   (depois de testar o app localmente contra o Firestore com as regras novas publicadas).
4. Só depois de 1–3 confirmados, testar de ponta a ponta em produção (cadastro, login, quiz,
   painel admin) antes de considerar o RTDB aposentável (D3).

**Aceite:** nenhum import de `firebase` fora de `services/` ✅ · `fmst8` não existe mais no
repo ✅ · teste provando que aluno A não lê dado de aluno B ✅ (validado no emulador, 15/15 —
falta só publicar em produção, item 1 acima).

---

## 🧱 ETAPA 4 — Reestruturação da aplicação *(~1 semana)*

**✅ Etapa 4 — CONCLUÍDA por completo em 2026-08-06/07** (4.1/4.2/4.4/4.5 feitos em 2026-08-05;
4.3 — adiado naquela sessão por depender de persistência que ainda não existia — fechado numa
sessão dedicada em 2026-08-06/07, ver detalhamento no item).

- [x] **4.1** `App.tsx` de 694 → 16 linhas *(feito em 2026-08-05)*. `components/layout/ErrorBoundary.tsx`
  + `AppLayout.tsx`; `features/auth/ProtectedRoute.tsx` (orquestrador) + `LoginView.tsx` +
  `PeriodOnboardingView.tsx`; `routes/AppRoutes.tsx` (lazy imports, os 7 "Flow", `Router`).
  Extração mecânica, zero mudança de comportamento — verificado com typecheck/lint/build/vitest
  e smoke test Playwright em 5 rotas públicas.
- [x] **4.2** Zero escrita de banco no JSX — **já resolvido pela Etapa 3**: os callbacks inline
  em `QuizFlow`/`OsceFlow`/`LabFlow` (hoje em `routes/AppRoutes.tsx`) chamam
  `saveQuizResult`/`saveOsceAnalytics`/`submitSurvey` dos services, não mais `push(ref(db,...))`
  direto. Ainda são lambdas inline nas rotas (não viraram funções nomeadas em arquivo
  separado) — se isso incomodar no futuro é polimento, não dívida de arquitetura.
- [x] **4.3** Os "Flow" de Simulado/OSCE/Laboratório viram rotas reais *(concluído em
  2026-08-06/07, sessão dedicada, como planejado no adiamento original)*.

  **Rotas novas** em `routes/AppRoutes.tsx`:
  ```
  /disciplina/:id/simulado/executar
  /disciplina/:id/osce/configurar/:mode      (mode = static|ai|rpg, path param)
  /disciplina/:id/osce/estacao/:stationId
  /disciplina/:id/lab/simulacao/:simId
  ```
  Quiz não precisou de persistência nova — `QuizSetupView` já grava as questões escolhidas no
  `localStorage` antes de `onStart`; a rota de execução só lê essa chave de volta. OSCE/Lab
  precisaram de fetch por ID, que não existia: `fetchOsceStationById`
  (`services/osceService.ts`) e `fetchLabSimulationById` (`services/labService.ts`), padrão
  `getDoc(doc(...))` igual já usado em `authService`/`configService`. `firestore.rules` não
  precisou mudar (a regra de leitura já cobria `getDoc` igual cobria `getDocs`). `onBack` das
  rotas novas usa `navigate(-1)` — histórico de navegador de verdade agora, em vez de
  `setStep(...)` manual.

  **Verificado com Playwright ad-hoc** (contra `npm run dev` local, 2 contas de teste
  descartáveis `qa.claude.etapa43*@example.com`, senha `ClaudeTest#2026!` — mesmo padrão de
  sessões anteriores, apagar em Firebase Console quando for limpar):
  - **Quiz** (`hm1`/periodo1): navega pra `/executar` ✅ · F5 no meio permanece ✅ · botão
    voltar cai no setup, avançar volta pro executar ✅ · acesso direto a `/executar` sem
    localStorage cai no setup ✅.
  - **OSCE estático** (`hm1`/periodo1, único modo com estação seedada em N1): setup → estação
    (`/osce/estacao/<firebaseId>`) ✅ · F5 permanece na mesma estação ✅ · cadeia de voltar
    (estação → configurar → mode-selection) ✅ · ID de estação inexistente e modo inválido na
    URL caem no fallback sem crash ✅. **13/13 verificações automatizadas passaram.**
  - **OSCE RPG/IA** (`hm2`/periodo2): a navegação pras rotas `/osce/configurar/rpg` e
    `/osce/configurar/ai` funciona (confirmado), mas **não havia nenhuma estação RPG/IA
    cadastrada** em N1 nem N2 no banco atual pra testar a execução de ponta a ponta — limitação
    de dado de teste, não algo que dava pra contornar sem popular o banco. O código de
    despacho (`station.mode === 'rpg' → DynamicOsceView`, `'ai' → OsceAIView`) é estruturalmente
    idêntico ao caminho estático já validado.
  - **Laboratório**: nenhuma das disciplinas UC do período1 testadas (`uci`, `ucii`, `iesc1`,
    `uccg1`) tinha simulação cadastrada pra testar a execução real — mesma limitação de dado. O
    fallback de ID inválido (`/lab/simulacao/<inexistente>` → volta pra lista) foi confirmado
    funcionando; o componente de execução (`LabExecFlow`) usa o mesmo padrão comprovado do
    `OsceExecFlow`.
  - `npx tsc --noEmit`, `npm run lint` (22 pré-existentes, nenhum novo), `npx vitest run`
    (44/44), `npm run build` — todos verdes antes e depois do teste manual.

  ✅ **Achado durante o teste manual, corrigido na mesma sessão (ver handoff no topo do
  documento para os detalhes técnicos completos):** parte das questões do Simulado Teórico
  migradas ao Firestore tinham `id: undefined` (só `firebaseId`), quebrando a gravação parcial
  por questão e provavelmente explicando o achado não resolvido da Etapa 4 sobre a "2ª questão
  aparecendo já respondida". Causa raiz: `scripts/migrate-rtdb-to-firestore.mjs` usa o `id`
  original como ID do documento e remove o campo de dentro dos dados de propósito. Corrigido em
  `services/questionsService.ts`/`osceService.ts`/`labService.ts` (`id: data.id ?? d.id` na
  leitura) — não é regressão desta mudança de rotas, é pré-existente desde a migração da Etapa 3.

  🟢 **Decisão nova, tomada com o usuário durante este item (ver D9):** por enquanto, só o
  Simulado Teórico conta resultado/nota — Laboratório, OSCE Estático, OSCE RPG e OSCE IA
  pararam de salvar (`utils/resultsPolicy.ts`). Motivada por uma pergunta lateral (o modo IA
  nunca salvou nada, achado ao ler `OsceAIView.tsx`) que o usuário decidiu expandir depois de
  ver o inventário completo do que cada modo salva hoje. `AdminStats` ("Estatísticas") e
  `AdminAnalytics` ("Research Analytics") pararam de exibir esses tipos — dado antigo
  permanece no Firestore, só ficou escondido nas duas telas.
- [x] **4.4** Quebrar `constants.tsx` (1.145 linhas) → `data/periods.ts`, `data/disciplines.ts`,
  `data/questions.ts` (`INITIAL_QUESTIONS`), `data/medicalEvents.ts`, `theme.ts` *(feito em
  2026-08-05)*. `THEME` nunca foi importado em lugar nenhum antes — preservado no novo
  arquivo, não é escopo desta etapa decidir se deveria existir. Efeito colateral bom: os dados
  de congressos médicos (`MEDICAL_EVENTS_2026`) saíram do bundle principal, já que agora só o
  `MedicalEventsView` (lazy) importa `data/medicalEvents.ts`.
- [x] **4.5** Estrutura `features/{auth,quiz,osce,lab,materials,admin}` *(feito em 2026-08-05)*.
  `git mv` preservando histórico: `views/{QuizSetupView,QuizView}` → `features/quiz/`;
  `views/{OsceView,DynamicOsceView,OsceSetupView,OsceAIView,OsceModeSelectionView}` →
  `features/osce/`; `views/{LabListView,LabQuizView}` → `features/lab/`;
  `views/SummariesListView` → `features/materials/`; `views/AdminView` +
  `components/admin/*` → `features/admin/` (`AdminView.tsx` + `components/`). Views que não se
  encaixam nos 6 domínios (Period/Home/Discipline/Calculators/CareerQuiz/References/
  Simulators/Survey*/MedicalEvents/StudentDashboard) continuam em `views/` — não fazia sentido
  criar uma feature só pra elas. Só ajuste de profundidade de import relativo, zero mudança de
  comportamento; typecheck/lint/build/vitest limpos + smoke test local.
- [x] **4.6** Bundle: investigado em 2026-08-05. **`jspdf`/`jspdf-autotable` já só são importados
  em `AdminStats.tsx`**, que só carrega dentro do chunk lazy de `/admin` — nunca estiveram no
  bundle principal. `html2canvas` nem é importado diretamente no código (dependência
  transitiva do jsPDF, já isolada em chunk próprio pelo Vite). O alvo "principal < 400 KB" do
  audit original parece ter sido um diagnóstico equivocado: hoje o bundle principal (~844 KB,
  219 KB gzip) é dominado por React+ReactDOM+react-router-dom+Firebase (Auth+Firestore+Storage)
  — código que toda página precisa, carregado antes do login. Reduzir mais exigiria lazy-init
  do Firebase Storage (só carregar quando materiais/lab realmente usam upload) — mudança de
  risco médio que toca vários services; não tentada sem poder testar upload de arquivo contra
  produção. Registrado como próximo passo real, não "dynamic import de jspdf" (que já era
  verdade).

### 🧪 Teste de ponta a ponta contra produção (2026-08-05, com conta descartável)

Depois de mover os arquivos (4.5), testei o fluxo real logado contra
`lunamedclass.vercel.app` via Playwright — cadastro real, navegação por período/disciplina,
carregamento do banco de questões, início de simulado. **Confirma que o pipeline inteiro da
Etapa 3 funciona**: cadastro cria perfil no Firestore, `config/periods`/`config/disciplines`
carregam certo, `questions` (860 migradas) aparecem corretas na tela (ex: HM1/N1 mostrou 5
bancos oficiais de 40 questões cada). Zero erros de console em todas as telas visitadas.

🟡 **Achado ao tentar responder a 2ª questão de um simulado:** depois de confirmar a resposta
da questão 1 e clicar "PRÓXIMA", a questão 2 apareceu já em estado de feedback/resposta
revelada (com as opções desabilitadas), sem eu ter clicado em nada — mas o contador
"Progresso 0/3" e "3 pendentes" não bateu com isso. Não consegui concluir se é um bug real ou
um artefato da minha automação (o clique certo pode ter caído no elemento errado durante uma
transição). **Importante: não mexi em `InteractiveQuiz.tsx` nem na lógica de `QuizView.tsx`
nesta sessão** — só movi os arquivos de lugar (4.5) e ajustei imports; se for um bug de
verdade, é pré-existente, não uma regressão desta etapa. Vale o usuário testar manualmente
respondendo um simulado curto (2-3 questões) pra confirmar se reproduz.

✅ **Investigado em 2026-08-06 (leitura de código, sem precisar reproduzir):** em
`components/InteractiveQuiz.tsx`, o flag `isAnswered` de cada questão (`userAnswer =
answers[q.id]; isAnswered = userAnswer !== undefined`) e os contadores `answeredCount`/
`unansweredCount` usados na barra de progresso e no badge "pendentes" **vêm exatamente do
mesmo objeto de estado `answers`**, calculados no mesmo render. Não existe caminho no código
para eles divergirem (questão 2 aparecer respondida enquanto o contador mostra 0/3) dentro de
um único render — não achei bug estrutural. Explicação mais provável: a automação Playwright
capturou um frame no meio da transição `animate-in slide-in-from-right-4 duration-500` entre
questões, ou um clique duplo/mal direcionado durante a transição. **Não abri item de correção
sem uma reprodução real.** Se o usuário reproduzir manualmente respondendo um simulado curto,
vale reabrir como bug com passos claros.

🧹 **Limpeza pendente:** ficaram ~15 contas de teste descartáveis em
`Firebase Console → Authentication`, todas com prefixo **`qa.claude.etapa4`** no e-mail
(padrão `qa.claude.etapa4*@example.com`, senha `ClaudeTest#2026!` se precisar inspecionar
alguma antes de apagar). Não deu pra limpar via script porque `scripts/serviceAccount.json`
já tinha sido apagada (corretamente) antes desse teste. Basta buscar "qa.claude.etapa4" na
lista de usuários do Authentication e apagar em lote — cada uma tem um perfil correspondente
em `users/{uid}` no Firestore que fica órfão mas inofensivo (nenhuma delas concluiu um
simulado até salvar resultado, então não deixaram `quizResults`).

---

## 🔒 ETAPA 5 — Prevenção contínua *(~3 dias)*

**➡️ Itens 5.1, 5.2 e 5.3 concluídos e enviados a `origin/main` — próxima ação é o item 5.4**
(rate limiting em `/api/chat`). Ver detalhamento de cada item mais abaixo nesta seção.

✅ **Revogar a service account key antiga** (`firebase-adminsdk-fbsvc@monitor-virtual-fms`, key
id `cd829135ab8da1c63a26bf665a81f9efba8792b3`) — **feito pelo usuário, confirmado em
2026-08-06.** Era a pendência de segurança mais velha do projeto (aberta desde a Etapa 0,
04/08) — a credencial de admin que ficou exposta em texto plano no histórico da conversa
finalmente parou de ser válida. Nenhuma pendência de segurança conhecida em aberto no momento.

✅ **Apagar ~15 contas de teste** `qa.claude.etapa4*@example.com` — **feito pelo usuário
manualmente em 2026-08-06** (Firebase Console → Authentication). Tentativa de automação via
token OAuth do `firebase-tools` tinha sido bloqueada pelo sandbox do Claude Code em sessão
anterior — ver [[limite-automacao-credenciais-2026-08]] na memória.

- [x] **5.1** Testes das Security Rules no emulador, rodando no CI — *a autorização vira testável, que é onde o projeto mais falhou*. *(feito em 2026-08-06)* `scripts/test-firestore-rules.mjs` já existia da Etapa 3 (validado manualmente, 15/15); esta sessão só automatizou:
  novo script `npm run test:rules` (`firebase emulators:exec --only firestore "node
  scripts/test-firestore-rules.mjs"`), `@firebase/rules-unit-testing@^5.0.1` (peer dep exige
  `firebase@^12`, por isso não a `^4.x` sugerida no comentário original do script) e
  `firebase-tools@^14.0.0` como devDependencies (antes só rodava via `npx` ad hoc). CI
  (`.github/workflows/ci.yml`) ganhou `actions/setup-java@v4` (Temurin 21 — o emulador do
  Firestore roda na JVM), `actions/cache@v4` no `~/.cache/firebase/emulators` (evita rebaixar o
  `.jar` de ~40MB a cada run) e o passo `npm run test:rules` entre `test` e `build`. Rodado
  localmente antes de mexer no CI: **15/15 passaram**, typecheck/lint (22 problemas
  pré-existentes, nenhum novo)/vitest (4/4)/build todos verdes.
- [x] **5.2** Testes de regra de negócio: médias, filtro N1/N2, pontuação OSCE *(feito em
  2026-08-06)*. As fórmulas viviam como closures dentro de componentes (`views/CalculatorsView.tsx`,
  `features/osce/OsceView.tsx`, `features/quiz/QuizSetupView.tsx`), sem como testar
  isoladamente — extraídas para `utils/gradeCalculations.ts`, `utils/osceScoring.ts` e
  `utils/questionFilters.ts` (mesmo padrão de `utils/csvHelper.ts`), extração mecânica sem
  mudança de comportamento, componentes agora só chamam as funções puras. 36 testes novos
  (`*.test.ts` ao lado de cada módulo, convenção já usada no projeto): médias de UC/IESC/UCCG/
  HabMed com os pesos oficiais, pontuação OSCE (ordem certa/errada, penalidade por erro, piso
  em zero, gabarito vazio) e o filtro de unidade N1/N2 (questão legado sem `unit` conta como
  N1; disciplina UC ignora o filtro). Verificado: `tsc`/lint (22 problemas pré-existentes,
  nenhum novo)/vitest (36/36)/build limpos, e smoke test manual com Playwright contra
  `localhost:3000/calculators` confirmando que UC (4.34), HabMed (10.00) e IESC (10.00) batem
  exatamente com o valor calculado antes da extração — zero regressão visível.

  🟢 **Achado durante os testes, corrigido na mesma sessão (decisão do usuário):** IESC e UCCG
  usavam `parseFloat` puro nos campos de nota, sem suporte a vírgula decimal (`"8,5"` virava
  `8`) e sem fallback para campo vazio (um campo em branco fazia o cálculo inteiro virar `NaN`
  e a tela mostrar **"0.00"**, indistinguível de uma nota zero real, porque `NaN` é falsy em JS
  e o componente cai no fallback `result ? ... : "0.00"`). `calculateIescBase`/`calculateUccgBase`
  em `utils/gradeCalculations.ts` passaram a usar o mesmo `toNumberComma` que UC/HabMed já
  usavam. Confirmado com Playwright contra `/calculators`: 1 campo com vírgula (`"8,5"`) foi de
  8.00→9.78; 1 campo vazio foi de "0.00"(enganoso)→8.50(correto). Testes atualizados para
  refletir o comportamento corrigido. `tsc`/lint(22 pré-existentes)/vitest(36/36)/build verdes.
- [x] **5.3** Sentry no lugar dos 40 `console.error` *(feito em 2026-08-06, escopo frontend)*.
  `sentry.ts` (novo, raiz) chama `Sentry.init` só em build de produção
  (`import.meta.env.PROD`), com `captureConsoleIntegration({ levels: ['error'] })` — captura os
  17 arquivos que já chamam `console.error` automaticamente, sem precisar editar cada um.
  `components/layout/ErrorBoundary.tsx` ganhou `captureReactException(error, errorInfo)` no
  `componentDidCatch`, para os erros de renderização que não passam por `console.error`. DSN
  fica em `VITE_SENTRY_DSN` — não é segredo (mesma categoria de `VITE_FIREBASE_API_KEY`: só
  permite enviar eventos, não dá acesso de leitura), documentado em `.env.example`. Verificado
  de ponta a ponta: build de produção local (`vite preview`, único modo em que `initSentry`
  ativa) + Playwright disparando um `console.error` real → **200 OK** no envelope enviado a
  `ingest.us.sentry.io` — confirma que o evento chegou de verdade no projeto, não só que o
  código compila.

  🟡 **Escopo consciente: só frontend.** Cheguei a instalar `@sentry/node` para cobrir o único
  `console.error` de `api/chat.ts`, mas descartei — o SDK Node do Sentry v10 arrasta
  `@opentelemetry/core@1.30.1`, que tem uma vulnerabilidade moderada conhecida
  (GHSA-8988-4f7v-96qf), e isso viraria dependência de produção só para cobrir 1 call site. A
  Vercel já mantém logs de função separadamente; monitorar `api/chat.ts` via Sentry fica como
  possível item futuro, não decidido agora.

  🟡 **Custo aceito:** bundle principal cresceu de 844 KB → 935 KB (219→250 KB gzip) com o SDK.
  Seguindo a mesma leitura do item 4.6 (bundle dominado por React+Firebase, carregado antes do
  login de qualquer forma) — não bloqueia, mas é o tipo de coisa que soma se mais SDKs entrarem.

  ✅ **`VITE_SENTRY_DSN` adicionada nas Environment Variables da Vercel pelo usuário em
  2026-08-06** — confirmado pelo usuário. Como env var só é lida em build, o deploy **atual**
  em produção ainda não tem isso embutido — passa a valer automaticamente no próximo deploy
  (qualquer novo `git push` a `main` já dispara um; não precisa de ação manual extra na Vercel).
- [x] **5.4** Rate limiting em `/api/chat` *(feito em 2026-08-06)*. `api/_lib/rateLimit.ts`
  (prefixo `_` para a Vercel não tratar como rota) — limitador em memória por IP
  (`x-forwarded-for`), duas janelas: 10 requisições/60s e 60/hora. `api/chat.ts` chama
  `isRateLimited` antes de qualquer coisa (antes até de olhar o body) e devolve `429` com
  mensagem em português quando estoura. 8 testes novos (`api/_lib/rateLimit.test.ts`) cobrindo
  as duas janelas, expiração e isolamento entre IPs — 44/44 no total. `tsc`/lint (22
  pré-existentes, nenhum novo)/build verdes.

  🟡 **Limitação assumida conscientemente, documentada no próprio arquivo:** é um teto por
  instância serverless, não distribuído — zera em cold start e não protege contra abuso
  coordenado de muitos IPs diferentes. Sobe bastante a barra contra o caso real descrito no
  handoff anterior (alguém batendo o endpoint em loop), mas não é uma garantia dura. Uma
  garantia dura pediria Vercel KV/Upstash — recurso externo que precisaria ser provisionado
  manualmente no dashboard da Vercel (fora do escopo deste item, mesmo padrão de decisão do
  5.3 sobre não adicionar `@sentry/node`). Não testado contra produção/`vercel dev` porque o
  projeto não tem esse script e a lógica é pura — coberta pelos testes unitários.

  🔵 **Achado não corrigido, fora do escopo deste item:** `/api/chat` hoje não verifica
  autenticação nenhuma (nem o frontend envia token, nem o backend checa) — qualquer request
  HTTP direto (sem estar logado no app) já era aceito antes desta mudança e continua sendo,
  só que agora limitado. Rate limiting é mitigação de custo/abuso, não controle de acesso.
  Fechar isso de verdade exigiria validar Firebase ID token no servidor (SDK `firebase-admin`
  + credenciais de service account como env var na Vercel) — mudança maior que "rate
  limiting", registrar como item novo se o usuário quiser endurecer isso further.
- [x] **5.5** `CLAUDE.md` com os padrões *(feito em 2026-08-06)*. Cobre as 3 regras pedidas
  (nenhum componente importa firebase / toda rota nova nasce protegida / todo dado de aluno é
  lido por query filtrada) mais o porquê de cada uma (D4/D5/D6), 3 lições de incidente já
  vividas neste projeto (isLoading do visitante deslogado, `parseFloat` sem vírgula no IESC/
  UCCG, `/api/chat` sem auth), convenções de código e os comandos de verificação. Documenta um
  padrão real do código como exemplo da regra 2: `/survey-report` não tem `<ProtectedRoute>`
  na rota, mas a Security Rule de `surveys/{id}` exige Custom Claim `admin` para leitura — a
  autoridade é a regra, não a UI (checado nesta sessão, lendo `firestore.rules` e o componente:
  não há vazamento, é a aplicação prática do D5).
- [x] **5.6** Dependabot + `npm audit` no CI *(feito em 2026-08-06)*. `.github/dependabot.yml`
  monitora `npm` e `github-actions`, PRs semanais. CI ganhou um passo `npm audit
  --audit-level=high` logo após `npm ci`, com `continue-on-error: true` — **visibilidade, não
  bloqueio**. Decisão consciente: `npm audit` hoje aponta 8 vulnerabilidades (1 crítica, 3
  altas, 4 moderadas), mas **todas exigem `--force` com breaking change** para corrigir. A
  única com relevância real de produção é `react-router-dom` (alta, CSRF em "RSC Mode" — modo
  que este app não usa, é SPA client-side tradicional); as outras 7 vêm de `firebase-tools`
  (devDependency só do emulador, não roda em produção). Bloquear o CI nelas sem uma decisão
  deliberada sobre o bump do `react-router-dom` (já adiado desde a Etapa 0/1 por ser breaking
  change) deixaria o pipeline vermelho sem caminho de correção imediato — mesmo problema que
  faria o lint ficar vermelho antes da Etapa 2. Dependabot vira o mecanismo de prevenção de
  verdade (PR automático a cada vulnerabilidade nova); o `npm audit` no CI é só visibilidade no
  log. Se o usuário quiser fechar as 8 atuais, o bump do `react-router-dom` é candidato a item
  novo — não feito aqui, decisão dele.

**✅ Etapa 5 — CONCLUÍDA em 2026-08-06** (5.1 a 5.6, todos os itens).

---

## 🚀 ETAPA 6 — Evolução

Só aqui entram funcionalidades novas. Base tipada, testada e com fronteiras claras.

- [x] **6.1 — Área + Subárea de Conhecimento + revisão cross-disciplina no Simulado Teórico**
  *(concluído em 2026-08-07, com um refinamento na mesma sessão depois do usuário ver a
  primeira versão rodando)*. Eixo de classificação transversal, independente de disciplina/UC/
  período — hoje o portal só organizava conteúdo por disciplina (UC específica) e por `theme`
  granular preso a cada disciplina. Caso de uso: aluno no fim do curso revisando por assunto,
  cruzando todas as UCs onde aquele assunto apareceu, sem precisar lembrar em qual UC foi dado.

  **Nome deliberadamente diferente de "Tema/Eixo"** (aba já existente no admin, conceito
  diferente — o `theme` por disciplina) — chamados de **Área** e **Subárea de Conhecimento**
  pra não colidir.

  🔄 **Refinamento pós-implementação (mesma sessão):** a primeira versão tinha só 1 eixo
  (Área) e o campo era **obrigatório** no cadastro de questão. O usuário reconsiderou depois de
  ver rodando: (1) obrigatório trava o cadastro de conteúdo novo — melhor ir classificando aos
  poucos; (2) 1 eixo só não bastava pro exemplo real ("Anatomia" + "Sistema Reprodutor
  Feminino" são duas coisas diferentes — área ampla vs. assunto específico). Decisão fechada:
  **dois eixos independentes, ambos opcionais, sem cascata entre eles** (a mesma subárea pode
  combinar com várias áreas — ex. "Sistema Reprodutor Feminino" em Anatomia, Histologia,
  Fisiologia...). Servem pra todo tipo de disciplina do currículo (UC, Habilidades Médicas,
  IESC, UCCG), não só ciências biomédicas clássicas.

  **Modelo**: `AreaConhecimento`/`SubareaConhecimento { id, label }` em `types.ts`;
  `Question.areaConhecimentoId`/`subareaConhecimentoId` ambos opcionais, sem validação de
  obrigatoriedade no formulário. `config/areasConhecimento` + `config/subareasConhecimento` no
  Firestore, mesmo padrão de `config/periods`/`config/disciplines`
  (`services/configService.ts` — CRUD generalizado num helper genérico `createTagListEntry`/
  `renameTagListEntry`/`deleteTagListEntry` reaproveitado pelos dois eixos, em vez de duplicar
  a lógica; exposto via `useAppConfig`/`DataContext`).

  **Únicos 2 docs de `config/*` com leitura pública** (`firestore.rules`) — decisão consciente:
  as listas (só rótulos, sem dado sensível) precisam aparecer em `/simulators` pra visitante
  deslogado; as perguntas em si continuam exigindo login normalmente. 6 cenários em
  `scripts/test-firestore-rules.mjs` confirmando isso (anônimo lê áreas/subáreas, não escreve;
  admin escreve) sem abrir `config/periods`/`disciplines`/`featureFlags` (21/21 no total).

  **Admin**: componente `AdminTagList.tsx` genérico (título/descrição/CRUD via props) — usado
  duas vezes (`AdminView.tsx`) pras abas "Áreas de Conhecimento" e "Subáreas de Conhecimento",
  em vez de dois arquivos quase-idênticos. `AdminQuestions.tsx` ganhou os dois seletores
  (opcionais) nos dois formulários (import CSV e modal manual); editar uma questão permite
  também **limpar** uma classificação já existente (dropdown em branco), não só trocar.

  **`/simulators` deixou de ser mockup morto** — os 8 cards antigos apontavam pra rotas que não
  existiam no roteador (`/lab-anatomy`, `/prescription-simulation` etc., achado nesta sessão).

  🔄 **2º refinamento pós-implementação (mesma sessão):** a primeira versão fez `/simulators`
  virar diretamente a lista de Áreas — o usuário apontou que isso pulava um nível: a rotina
  pretendida é **clicar em "Simuladores" → escolher o TIPO de simulador (Lab, Paciente
  Virtual, RPG, Simulado Teórico...) → só depois escolher o tema**. Corrigido pra 2 níveis:
  - `views/SimulatorsView.tsx` — volta a ser a lista de **tipos** (Simulado Teórico,
    Laboratório Virtual, OSCE Estático, OSCE RPG, Paciente Virtual), baseada em funcionalidade
    real do app (não resgatei os cards 100% fantasiosos do mockup original, tipo
    "Propedêutica", que nunca corresponderam a nada implementado). Só **Simulado Teórico** é
    clicável — os outros aparecem com badge "Em breve" (`opacity-70 grayscale`, mesmo padrão
    visual já usado em `DisciplineView.tsx` pra feature bloqueada) até ganharem Área/Subárea
    também.
  - `features/simulators/TeoricoAreaListView.tsx` (novo) — o que antes vivia em
    `SimulatorsView.tsx`: lista as Áreas reais, com link "← Voltar aos Simuladores".
  - Rotas: `/simulators` (tipos, pública) → `/simulators/teorico` (áreas do Simulado Teórico,
    pública) → `/simulators/teorico/:areaId` (configurar, protegida) →
    `/simulators/teorico/:areaId/executar` (protegida). Escolher uma área ainda leva à
    configuração de quantidade/ordem cross-disciplina, sem filtro N1/N2, **com filtro opcional
    por Subárea** (só mostra as que de fato têm questão dentro da área escolhida) →
    reaproveitando **`QuizView` sem nenhuma modificação** (objeto `SimulationInfo` sintético).

  🔄 **3º refinamento pós-implementação (mesma sessão):** o usuário perguntou o que aconteceu
  com os simuladores que existiam no mockup original (8 cards) e deu 2 instruções novas:
  1. **Prescrição Farmacológica, Interpretação de Exames (como simulador próprio, não a
     categoria dentro do Lab), Propedêutica e Evolução Clínico-Hospitalar são planos reais**,
     não lixo do mockup — voltaram pra lista de `/simulators` como "Em breve" (mesmo badge).
  2. **Simulado Teórico saiu da lista de `/simulators`** — "por enquanto prefiro que deixe
     apenas dentro das disciplinas". Todo o código do fluxo por Área/Subárea continua intacto
     (`/simulators/teorico`, `AreaQuizSetupView.tsx`, admin) — só o card em `SimulatorsView.tsx`
     foi removido, nada foi revertido. Fácil religar depois (é 1 objeto na lista
     `SIMULATOR_TYPES`).
  3. **Princípio novo, aplicado já nesta sessão:** "ao adicionar um simulador dentro das
     disciplinas, ele já pode ficar disponível em /simulators" — Laboratório Virtual, OSCE
     Estático, OSCE RPG e Paciente Virtual (IA) já são features reais usadas hoje dentro do
     fluxo por disciplina, então viraram clicáveis em `/simulators` **mesmo sem navegação
     cross-disciplina própria ainda**: o clique leva pro início do fluxo normal (`/`, seleção de
     período), de onde o aluno já chega em cada um deles do jeito que já funciona hoje. Não é
     uma segunda vitrine por tema — é só destravar o acesso, honesto sobre pra onde leva.

  **Escopo desta rodada (decidido com o usuário):** só o Simulado Teórico teve o trabalho de
  Área/Subárea + fluxo cross-disciplina construído — e está temporariamente fora da lista
  pública por decisão do usuário, não por limitação técnica. Os 4 tipos com plano real
  (Prescrição/Exames/Propedêutica/Evolução) ainda não têm nenhuma implementação — "vamos
  trabalhar bem em cada um detalhadamente depois", segundo o usuário.

  🔄 **4º refinamento pós-implementação (mesma sessão, depois de ver produção no ar):** o
  usuário mostrou print de `lunamedclass.vercel.app/simulators` e apontou que o 3º refinamento
  tinha ficado sem sentido: clicar num tipo "disponível" (Laboratório Virtual etc.) só levava
  pra `/` (seleção de período) — não entregava nada além do que já existia. Fluxo desejado, no
  exemplo dele: *Laboratório Virtual → UCVI - Percepção, Consciência e Emoção → Anatomia →
  ORGANIZAÇÃO DO SISTEMA NERVOSO CENTRAL E MEDULA ESPINAL*, e pediu pra já separar o Laboratório
  por categoria (Anatomia/Histologia/Farmacologia/Exames), cada uma como card próprio. Decisão
  de escopo confirmada via pergunta: os 4 tipos de Lab **e** os 3 de OSCE (Estático/RPG/Paciente
  Virtual) nesta mesma rodada — 7 cards clicáveis no total.
  - `features/simulators/simulatorTypesConfig.tsx` (novo) — fonte única de
    título/descrição/ícone/destino dos 7 tipos reais (`AVAILABLE_SIMULATOR_TYPES`) e dos 4
    "Em breve" (`COMING_SOON_SIMULATOR_TYPES`), usada tanto por `SimulatorsView.tsx` quanto pela
    tela de seleção de disciplina. Nome cuidadosamente diferenciado: o card real vira
    "Laboratório de Exames" (categoria já existente, identificação de imagem) pra não colidir
    com o card futuro "Interpretação de Exames" (plano mais amplo, análise crítica).
  - `features/simulators/FilteredDisciplineListView.tsx` (novo) — presentacional: recebe a
    lista de disciplinas que de fato têm conteúdo daquele tipo (com contagem) e navega pro
    `buildPath` de cada uma ao clicar.
  - `routes/AppRoutes.tsx` — rota nova `/simulators/:typeSlug` (`TypeDisciplineListFlow`,
    dentro de `<ProtectedRoute>` — precisa ler `labSimulations`/`osceStations`, que não são
    públicas). Busca via `fetchLabSimulationsOnce()`/`fetchOsceStationsOnce()` (já existiam),
    filtra por `category`/`mode`, agrupa por `disciplineId`, cruza com `useData().disciplines`.
    Slug sem match cai em `<Navigate to="/simulators" replace />`.
  - `views/SimulatorsView.tsx` — os 7 cards disponíveis passam a vir de
    `AVAILABLE_SIMULATOR_TYPES`, linkando pra `/simulators/${slug}` (não mais `/`).
  - **Nenhuma mudança** em `LabListView.tsx`, `LabQuizView.tsx`, `OsceSetupView.tsx` ou
    `firestore.rules` — o destino final de cada card (`/disciplina/:id/lab?cat=X` e
    `/disciplina/:id/osce/configurar/:mode`) já existia e já funcionava desde o item 4.3; só
    faltava o nível intermediário "em qual disciplina esse tipo de conteúdo existe".

  🟡 **Lição de teste desta rodada:** o roteiro Playwright pareceu inicialmente flaky num dos
  checks (`/simulators/osce-estatico` às vezes "travava" numa tela de sincronização global) —
  investigado a fundo (inclusive comparando dev server vs. build de produção via `vite preview`,
  e isolando a sequência exata de navegação) até achar a causa real: o **seletor do script de
  teste** misturava CSS e `text=` numa única string separada por vírgula (sintaxe inválida do
  Playwright), o que fazia a espera falhar silenciosamente e o check rodar cedo demais. Corrigido
  com `.or()`; depois disso, 11/11 checks passaram de forma consistente, incluindo clique real
  até `/disciplina/hm1/osce/configurar/static`. Não era bug do `DataContext`/`AppLayout` (código
  não tocado nesta rodada).

  🟡 **Verificação parcial, limitação conhecida (herdada do 3º refinamento):** criar
  Área/Subárea e marcar questões ainda exige Custom Claim `admin`, que esta sessão não tem como
  conceder. Sem esse acesso, não dá pra popular Lab/OSCE com mais disciplinas de teste — a
  verificação desta rodada usou o dado real já existente no banco (1 disciplina com estação
  OSCE Estático, nenhuma com Lab de Anatomia ainda) e confirmou que o estado vazio
  ("Nenhuma disciplina com esse conteúdo cadastrado ainda.") também renderiza corretamente.

  `tsc`/lint (22 pré-existentes, nenhum novo)/vitest (44/44)/build verdes.

- [x] **6.2 — Brasão/ícone dos períodos + edição segura de `config/periods`**
  *(código concluído em 2026-08-18; falta o usuário aplicar em produção pelo painel)*. O crest `TURMA VIII` (`public/turma8.jpg`) acompanha a turma:
  sai do 2º período e vai para o 3º. O 2º período volta ao padrão dos outros 10 períodos —
  emoji em `Period.icon`, renderizado pelo fallback já existente em
  `views/PeriodSelectionView.tsx` — trocando o 🎓 genérico por **⚖️** (equilíbrio = "Ciclo da
  Homeostase", nome do próprio período; nenhum outro período usa esse emoji).

  ⚠️ **Achado que define o item:** `data/periods.ts` é só **fallback**. Quem manda para aluno
  logado é `config/periods` no Firestore (`hooks/useAppConfig.ts` só usa o arquivo local quando
  a leitura vem vazia ou negada). Mudar o arquivo altera apenas o visitante deslogado. E o
  botão "Injetar Estrutura (Seed)" do admin **não serve** para isso: `seedBaseStructure()` faz
  `setDoc` cru em `config/periods` **e** `config/disciplines`, apagando temas, referências,
  `status` e `lockedFeatures` editados pelo admin. Por isso o item inclui um caminho de
  escrita pontual.

  - `services/configService.ts`: `updatePeriodField(periodId, field, value)`, mesmo molde do
    `updateDisciplineField` já existente (lê o array, altera só o item alvo, regrava).
  - `data/periods.ts`: `crest` migra de `periodo2` para `periodo3`; `periodo2.icon` vira ⚖️.
  - Admin: edição de ícone/brasão por período, para o usuário aplicar em produção sem seed
    destrutivo e sem depender de uma sessão do Claude no próximo período.

  **Testes:** unitário provando que `updatePeriodField` preserva os demais campos e os demais
  períodos (o risco real aqui é justamente sobrescrever config); visual em `/` deslogado
  (círculo grande + marca d'água a 3% em `PeriodSelectionView`); aplicação em produção pelo
  painel e reconferência logado; `typecheck`/`lint`/`test`/`build`.

  ✅ **Entregue (2026-08-18):**
  - `utils/configItems.ts` + `utils/configItems.test.ts` (9 casos): `setItemField` e
    `removeItemField`, puros. `removeItemField` existe porque o Firestore **rejeita
    `undefined`** numa escrita — tirar um brasão exige apagar a chave, não gravar undefined.
    `updateDisciplineField` passou a usar o mesmo util (o `map` inline estava duplicado).
  - `services/configService.ts`: `updatePeriodIcon` / `updatePeriodCrest(periodId, crest|null)`
    sobre um `updatePeriodField` interno, no mesmo molde do lado de disciplinas.
  - `data/periods.ts` (fallback do visitante deslogado): `crest: '/turma8.jpg'` migrou para
    `periodo3`; `periodo2.icon` virou ⚖️.
  - `features/admin/components/AdminPeriods.tsx` + aba "Períodos" no `AdminView`: preview do
    emoji/brasão, edição por período, salvar só o que mudou, botão de remover brasão.
  - Verificação: `typecheck` ✅, `vitest` 53/53 (44 antes + 9 novos) ✅, `lint` 22 problemas
    (os mesmos pré-existentes, nenhum nos arquivos tocados) ✅, `build` ✅, e conferência no
    bundle de produção: `periodo3` com `crest`, `periodo2` com `icon:"⚖️"` e sem `crest`.

  🟡 **Pendente com o usuário (não dá para fazer sem Custom Claim `admin`):** aplicar em
  produção pela aba "Períodos" — só isso muda o que o **aluno logado** vê, já que
  `config/periods` no Firestore tem precedência sobre `data/periods.ts`.

- [x] **6.3 — Flashcards com repetição espaçada (estilo Anki) no Laboratório Virtual**
  *(concluído em 2026-08-18 — ⚠️ **parcialmente superado pelo item 6.5 no mesmo dia**, depois
  do usuário testar em produção: o modelo entregue aqui só tinha os intervalos em dias, sem os
  degraus em minutos que fazem o "não lembrei" voltar rápido. Ler o 6.5 antes de mexer neste
  código)*. Hoje o Lab tem autoavaliação binária "Acertei/Errei"
  (`features/lab/LabQuizView.tsx`) que só alimenta estatística — não muda o que o aluno vê
  depois. Pedido do usuário: 3 botões (Difícil/Médio/Fácil) onde o difícil reaparece mais e o
  fácil menos, **independente por usuário**, e recomendação do que ele mais erra.

  **Motor (SM-2 simplificado)** em `utils/srs.ts` + `utils/srs.test.ts` — regra de negócio pura
  em `utils` com teste ao lado, como manda o CLAUDE.md:
  `SrsCardState { cardId, answerLabel, ease, intervalDays, repetitions, lapses, reviews,
  dueAt, lastRating, lastReviewedAt }`; `hard` → intervalo 0 (volta na mesma sessão) e
  `ease -= 0.2` com piso 1.3, `lapses++`; `medium` → `interval * ease`; `easy` →
  `interval * ease * 1.3` e `ease += 0.15`. `buildSessionQueue()` põe vencidos primeiro,
  depois inéditos, e reinsere o card "Difícil" ~4 posições à frente (é isso que dá a sensação
  de "aparece mais vezes"). `getWeakestCards()` rankeia por `lapses`/`ease` = a recomendação
  de estudo.

  **Persistência:** subcoleção `users/{uid}/flashcardProgress/{simulationId}`, 1 doc por
  simulação com mapa `cards: { [questionId]: SrsCardState }`. Doc único em vez de 1 doc por
  card porque uma lâmina de 150 imagens viraria 150 leituras por sessão (~30 KB no mapa, longe
  do limite de 1 MB). Sob `users/{uid}` porque o isolamento por aluno passa a vir da **rota do
  documento**, não de um `where` que uma tela nova pode esquecer (regra 3 por construção).
  ⚠️ Regras do Firestore **não são recursivas**: `match /users/{uid}` não cobre a subcoleção —
  precisa de `match /users/{uid}/flashcardProgress/{simId}` explícito. Service novo:
  `services/flashcardsService.ts`. `answerLabel` fica denormalizado no estado para o dashboard
  citar a lâmina sem baixar a simulação inteira.

  **UI:** modo "Flashcards (Revisão Espaçada)" **pré-selecionado** no setup do Lab, convivendo
  com Sequencial/Aleatório/Intervalo (decisão do usuário — o modo intervalo é uso real de
  véspera de prova). Cada botão mostra quando o card volta ("Difícil · agora", "Médio · 3 d",
  "Fácil · 8 d"). Badge "X para revisar" em `LabListView`; bloco "seus pontos fracos" no
  `StudentDashboardView`.
  ⚠️ Manter a gravação gota-a-gota em `quizResults` (hard → 0/1, medium|easy → 1/1), senão
  `AdminStats` para de enxergar o Lab.

  **Testes:** o grosso em `utils/srs.test.ts`, sem Firebase (piso do ease; 3× "fácil" leva o
  intervalo a semanas; "difícil" reinsere na sessão e derruba o intervalo; fila ordena vencidos
  antes de inéditos; ranking por lapses). `npm run test:rules` com 4 cenários de isolamento
  (aluno A lê/escreve o próprio ✅, lê/escreve o de B ❌, anônimo ❌). Manual com 2 contas
  provando estado independente; persistência ao sair e voltar da rota; `AdminStats` ainda
  contabilizando Lab.

  ✅ **Entregue (2026-08-18):**
  - `utils/srs.ts` + `utils/srs.test.ts` (27 casos): `createInitialCardState`,
    `getOrCreateCardState`, `reviewCard`, `formatDueLabel`, `buildSessionQueue`,
    `getSessionCounts`, `reinsertForRetry`, `getWeakestCards`. Exatamente o desenho planejado
    (piso de ease 1.3, "Difícil" reinsere ~4 posições à frente na mesma sessão via
    `reinsertForRetry`, "Fácil" acumula bônus de 1.3× sobre o ease).
  - `services/flashcardsService.ts`: `fetchFlashcardProgress`, `upsertFlashcardCardState`
    (escreve só `cards.<cardId>` via `setDoc(..., {merge:true})` — merge recursivo do
    Firestore, não regrava o mapa inteiro a cada card revisado, evita corrida entre abas) e
    `fetchAllFlashcardProgressDocs` (lista a subcoleção inteira do aluno numa leitura só, sem
    precisar saber os IDs das simulações de antemão — é o que alimenta o dashboard).
  - `firestore.rules`: `match /users/{uid}/flashcardProgress/{simulationId}` com
    `allow read, write: if isOwner(uid)`. 5 cenários novos em
    `scripts/test-firestore-rules.mjs` (26/26 no total, emulador local com Java):
    dono lê/escreve o próprio ✅, outro aluno lê/escreve o de outrem ❌, anônimo ❌.
  - `features/lab/LabQuizView.tsx`: modo "Flashcards (Revisão Espaçada)" pré-selecionado,
    convivendo com Sequencial/Aleatório/Intervalo (inalterados). Botões Difícil/Médio/Fácil
    mostram "volta em Xd" antes do clique (via `formatDueLabel`); tela de fim de sessão com
    revisados/difíceis; "Difícil" reinsere sem avançar o índice (efeito visual de "reaparecer
    na mesma sessão"). Extraídos `QuestionMedia`/`AnswerReveal` como subcomponentes locais,
    reaproveitados pelos dois modos de execução (flashcard e clássico) — a imagem/dicas eram
    ~80 linhas idênticas duplicadas entre os dois branches. Compatibilidade com o analytics
    existente preservada: `hard` → 0/1, `medium`/`easy` → 1/1, mesmo `onSaveResult` opcional
    de antes (hoje sempre `undefined` em produção por D9 — Lab não conta nota).
  - `features/lab/LabListView.tsx`: badge "N para revisar" por simulação, calculado só sobre a
    lista já filtrada em tela (não o laboratório inteiro).
  - `views/StudentDashboardView.tsx`: bloco "Seus Pontos Fracos no Laboratório Virtual" — top 5
    cards globais por `lapses`/`ease`, cada um linkando direto pra `/disciplina/:id/lab/
    simulacao/:simId` daquele lab. Enriquecimento (título/disciplina/unidade) via
    `fetchLabSimulationById`, só para os poucos labs de origem do top 5, não pra tudo.
  - `routes/AppRoutes.tsx`: `userId` (uid do `currentUser`) passado para `LabQuizView` e
    `LabListView` — ambas as rotas já vivem sob `<ProtectedRoute>`, então `currentUser` está
    sempre presente ali.
  - Verificação: `typecheck` ✅, `vitest` 80/80 ✅, `test:rules` 26/26 ✅ (emulador local),
    `lint` 22 problemas (os mesmos pré-existentes, nenhum novo) ✅, `build` ✅.

  🟡 **Escopo não coberto nesta rodada:** o link de "pontos fracos" no dashboard leva pro
  início da sessão daquele lab (flashcard pré-selecionado), não pra um baralho filtrado
  contendo só aquelas lâminas específicas — construir um "modo revisão de N cards
  específicos" ficaria para uma iteração futura, se o usuário sentir falta.

- [~] **6.4 — Liberação de conteúdo por disciplina × unidade × tipo (painel admin)** — ⏹️
  **ENCERRADO SEM EXECUTAR, por decisão do usuário em 2026-08-22:** *"já funciona bem, acho que
  por enquanto não precisa se esforçar tanto nessa proteção"*. A aba "Acessos" + o item 6.8
  cobrem a necessidade real (dosar conteúdo ao longo do semestre). A camada de Security Rules
  fica **conscientemente** de fora: a trava é de interface e um aluno com o SDK do Firebase
  ainda lê conteúdo de unidade bloqueada. **Não é autorização — é curadoria pedagógica.**
  Reabrir só se o conteúdo passar a ter valor que justifique proteção real (prova, gabarito
  antes da aplicação).

  *Descrição original do item, preservada caso seja reaberto:*
  *(planejado em 2026-08-18; ⚠️ **em grande parte SUPERADO pelo item 6.8**, ver adiante — a aba
  "Acessos" já fazia o essencial e ganhou granularidade de unidade. O que resta deste item é
  só a camada de Security Rules, que é problema de segurança, não de pedagogia. Reavaliar com
  o usuário antes de executar: pode não valer o risco de índice + backfill + rules.)*. Pedido do usuário: início de período, todo o conteúdo já
  carregado no banco **não** deve ficar disponível — ele quer ir liberando conforme o semestre
  anda, **em lote por disciplina/unidade, não item por item**, e valendo para **todos** os
  tipos de conteúdo (materiais, lab, questões, OSCE).

  ⚠️ **Por que não um gate central puro** (só `config/contentRelease` consultado por `get()`
  nas rules, que seria o mais elegante): quebraria as leituras cross-disciplina. Tanto
  `services/questionsService.ts` quanto `services/osceService.ts` têm ramo **sem filtro de
  disciplina**, e é exatamente ele que alimenta o Simulado Teórico por Área (item 6.1). Como
  "rules não são filtros", uma regra baseada em `resource.data.disciplineId` faz a query
  inteira falhar se **um único** documento do resultado estiver bloqueado.

  **Desenho aprovado pelo usuário (2026-08-18): gate central + campo denormalizado.**
  1. `config/contentRelease` = `{ gates: { "ucv|N1|materials": true, ... } }` — matriz
     disciplina × unidade × tipo. É a fonte da verdade e o que o admin opera.
  2. Cada doc de `materials`/`labSimulations`/`questions`/`osceStations` carrega
     `isPublished: boolean` **derivado** do gate; ligar um gate propaga em `writeBatch`
     (blocos de 500) para os docs daquela disciplina+unidade+tipo.
  3. Rules leem `resource.data.isPublished == true` — analisável em query, funciona igual em
     consulta por disciplina e em consulta cross-disciplina.
  4. Conteúdo novo herda o gate no momento da criação (o service consulta o gate antes de
     gravar); ação "ressincronizar gates" no admin cobre divergências.

  | # | O quê | Onde |
  |---|---|---|
  | 6.4.1 | `ContentKind`, `ContentGateKey`, `isPublished?` nos 4 tipos | `types.ts` |
  | 6.4.2 | `utils/contentRelease.ts` + teste: montar/parsear chave, normalizar unidade ausente (legado = N1), resolver "este doc está liberado?" | `utils/` |
  | 6.4.3 | `services/contentReleaseService.ts`: ler gates, ligar/desligar propagando em lote, ressincronizar | `services/` |
  | 6.4.4 | `where('isPublished','==',true)` nas queries de aluno dos 4 services + **`firestore.indexes.json` novo** (não existe hoje; `firebase.json` só declara `rules`) | `services/`, raiz |
  | 6.4.5 | Rules dos 4 matches + `config/contentRelease`; `create` de material por aluno forçado a `isPublished: false` | `firestore.rules` |
  | 6.4.6 | Backfill `isPublished: false` em tudo — script rodado **uma vez, pelo usuário** (exige Custom Claim admin) | `scripts/` |
  | 6.4.7 | Aba "Liberação de Conteúdo": matriz com switches + "liberar unidade inteira" | `features/admin/` |
  | 6.4.8 | Estado vazio honesto no aluno ("Conteúdo ainda não liberado pela monitoria") em vez de lista vazia sem explicação | Lab/Materiais/Quiz |

  **Testes:** `utils/contentRelease.test.ts` (unidade ausente cai em N1; gate desconhecido =
  **bloqueado**, nunca o contrário). `npm run test:rules`: aluno lê liberado ✅ / bloqueado ❌;
  aluno cria material com `isPublished: true` ❌ e com `false` ✅; aluno escreve em
  `config/contentRelease` ❌; admin lê e escreve tudo ✅. Emulador: ligar um gate propaga para
  todos os docs da disciplina+unidade numa escrita só, e material criado depois já nasce
  liberado. **Regressão do 6.1** (o teste que justifica o desenho): `/simulators/teorico/:areaId`
  com questões de 3 disciplinas, uma bloqueada — a sessão monta com as outras duas, não falha
  inteira.

  ⚠️ **Ordem de publicação obrigatória:** índices → backfill → rules → deploy do código. Fora
  dessa ordem a turma inteira fica sem conteúdo nenhum. É o único dos três itens que pode
  derrubar tela em produção — fazer por último, em horário de baixo uso, com rollback das rules
  à mão.

- [x] **6.5 — Laboratório Virtual vira Anki de verdade (retrabalho do 6.3)**
  *(concluído em 2026-08-18, depois do usuário testar o 6.3 em produção)*. O 6.3 entregou a
  **metade dos dias** do Anki (intervalos, ease, ranking de pontos fracos) mas **não a metade
  dos minutos** — que é justamente a que o aluno sente. Três queixas reais do usuário, todas
  confirmadas no código:

  1. **"O desempenho nos flashcards não está sendo contabilizado no Meu Desempenho."**
     Causa: **D9**, não bug. `routes/AppRoutes.tsx` passa
     `onSaveResult={isCountedResultType('laboratorio') ? ... : undefined}` e
     `COUNTED_RESULT_TYPES = ['teorico']` — ou seja, `onSaveResult` chega `undefined` e o
     `if (onSaveResult)` do `handleRateFlashcard` nunca dispara. Estava documentado no item 6.3
     ("hoje sempre undefined em produção por D9") mas **não foi dito em voz alta na entrega** —
     lição: quando uma decisão antiga silencia uma feature nova, avisar na hora da entrega, não
     só no plano.
  2. **"Os flashcards aparecem apenas de forma sequencial e não aleatória."** Bug real:
     `buildSessionQueue` empilha os inéditos na ordem original de `simulation.questions`, sem
     nenhuma opção de embaralhar dentro do modo flashcard.
  3. **"Não entendi como fica a repetição."** O modelo estava simplificado demais (só dias, sem
     os degraus em minutos). Junto veio um **bug confirmado rodando**: `reinsertForRetry` na
     **última** lâmina da fila devolve o card na mesma posição — apertar "Não lembrei" ali
     mostra a mesma lâmina em loop até o aluno apertar outra coisa. `previewInterval` também
     ficou como código morto (exportado, nunca chamado).

  **Modelo-alvo (o Anki de verdade):** 4 estados por card — `new`, `learning`, `review`,
  `relearning` — com degraus de aprendizado `[1min, 10min]`, reaprendizado `[10min]`, graduação
  em 1 dia, "fácil" pulando direto pra 4 dias, ease inicial 2,5 (piso 1,3). Os 3 botões são
  Again/Good/Easy do Anki (o "Hard", 4º botão, continua deliberadamente fora).

  | Sub-item | O quê |
  |---|---|
  | 6.5.1 | Reescrever `utils/srs.ts`: `phase` + `stepIndex`, degraus em minutos, ratings renomeados `hard/medium/easy` → `again/good/easy` |
  | 6.5.2 | Escalonador de sessão no lugar da fila plana: filas separadas (novas / revisão / aprendendo-por-horário) e `pickNextCard()` — mostra card de aprendizado vencido, senão intercala novas+revisão, senão *learn ahead* de 20 min, senão encerra. Mata o bug da última lâmina |
  | 6.5.3 | Os 3 modos antigos deixam de ser alternativas ao flashcard e viram **configuração dentro dele**: ordem (sequencial/aleatória), intervalo específico (lâmina X a Y) e limite de lâminas novas por sessão (campo configurável, **padrão vazio = sem limite**, decisão do usuário) |
  | 6.5.4 | Botões perdem o rótulo "Revisa em X" (pedido do usuário); entram os **3 contadores do Anki** (Novas · Aprendendo · Revisão) no topo da sessão + box "como funciona" no setup — é o que responde "não entendi a repetição" |
  | 6.5.5 | Desempenho: **1 resultado por sessão** com o detalhe de cada lâmina no array `details: QuizDetail[]` (campo que já existe e já é usado pelo Simulado Teórico) + painel próprio de flashcards no Meu Desempenho vindo do SRS (dominadas / aprendendo / revisar hoje / retenção) |
  | 6.5.6 | **Zerar** o progresso de flashcards existente (decisão do usuário — era só o teste dele; sem código de compatibilidade a carregar pra sempre) |

  **Por que 1 resultado por sessão e não 1 por lâmina** (o usuário perguntou explicitamente se
  daria sobrecarga): daria, e do lado da **leitura**. `subscribeToMyResults` carrega todos os
  `quizResults` do aluno num listener sem limite. Com 1 doc por lâmina, um aluno acumula ~4.000
  documentos num semestre → ~4.000 leituras **cada vez** que abre o dashboard; a cota gratuita
  de 50.000 leituras/dia estoura com 12 alunos abrindo a tela uma vez. Também afogaria a média:
  cada lâmina viraria um "simulado de 1 questão" competindo com os simulados teóricos reais.
  Com 1 doc por sessão são ~80 documentos por semestre, e o `details[]` preserva a
  granularidade por lâmina dentro do próprio documento (~5 KB numa sessão de 50, contra o
  limite de 1 MB). **A repetição espaçada em si nunca dependeu disso** — o estado por lâmina
  (ease/lapses/dueAt) sempre viveu em `users/{uid}/flashcardProgress`, e é de lá que sai o
  "não lembrei volta mais rápido".

  **Testes:** `utils/srs.test.ts` reescrito (os 27 casos atuais cobrem o modelo antigo) —
  degraus de aprendizado e graduação, lapso levando pra reaprendizado, `pickNextCard`
  respeitando horário e *learn ahead*, **"Não lembrei" na última lâmina da fila** (o bug de hoje
  vira teste de regressão), ordem aleatória embaralhando de verdade, limite de novas
  respeitando "vazio = sem limite". Mais `npm run test:rules` e teste manual com 2 contas.

  ✅ **Entregue (2026-08-18):**
  - `utils/srs.ts` **reescrito** + `utils/srs.test.ts` com **46 casos** (o anterior tinha 27 e
    cobria o modelo antigo): 4 fases, degraus `[1min, 10min]` / reaprendizado `[10min]`,
    graduação em 1 dia, "fácil" em 4, ease 2,5 com piso 1,3. Ratings renomeados para o
    vocabulário do Anki (`again`/`good`/`easy`). `lapses` ficou fiel ao Anki (só card já
    graduada) e entrou um `againCount` separado, que conta todo "não lembrei" — é ele que
    ranqueia os pontos fracos, senão erro em card nova não apareceria no ranking.
  - Escalonador novo: `buildSession` / `pickNextCard` / `applyAnswerToSession`, com fila de
    aprendizado ordenada por horário e *learn ahead* de 20 min. **Bug do 6.3 vira teste de
    regressão**: com outras lâminas na fila, "não lembrei" agora mostra a PRÓXIMA (antes podia
    repetir a mesma na hora).
  - `SRS_SCHEMA_VERSION = 2` + `normalizeProgress`: o formato do 6.3 é **descartado na leitura**
    (vira card nova). Zerou sem script destrutivo e sem exigir Custom Claim — o doc antigo é
    sobrescrito card a card conforme o aluno estuda.
  - `features/lab/LabQuizView.tsx` reescrito: os 3 modos antigos viraram **configuração dentro
    do flashcard** (ordem sequencial/aleatória, intervalo específico, limite de novas com
    padrão vazio = sem limite). Botões sem rótulo de prazo; entraram os **3 contadores do Anki**
    (Novas/Aprendendo/Revisão), o box "como funciona a repetição" e uma tela de espera para
    quando só restam lâminas de aprendizado fora da janela de learn ahead.
  - `utils/resultsPolicy.ts`: **D9 revista** — `laboratorio` volta a contar. `LabQuizView` grava
    1 resultado por sessão com `details[]` por lâmina, contando **acerto de primeira** (lâmina
    errada e depois acertada na mesma sessão conta como erro — senão bastaria insistir até
    acertar para a nota fechar em 100%).
  - `views/StudentDashboardView.tsx`: painel "Flashcards do Laboratório Virtual" (em estudo /
    dominadas / aprendendo / para hoje) vindo do estado SRS, e o ranking de pontos fracos agora
    por `againCount`.
  - `features/lab/LabListView.tsx`: badge passou a contar só o que precisa VOLTAR
    (aprendendo + revisão vencida) — com o critério antigo, um baralho inédito inteiro
    apareceria como pendência.
  - Verificação: `typecheck` ✅, `vitest` **99/99** ✅, `test:rules` 26/26 ✅ (emulador),
    `lint` 22 (os mesmos pré-existentes) ✅, `build` ✅ + conferência de que as 7 classes de cor
    usadas na tela sobreviveram ao CSS de produção (lição do `deb2a85`).

  🟡 **Não coberto:** taxa de retenção histórica no painel (exigiria um log de revisões, que
  hoje não existe — só o estado atual de cada card é guardado). O painel mostra o que é
  honestamente derivável do estado.


- [x] **6.6 — Retomar sessão de flashcards de onde parou**
  *(concluído em 2026-08-18, a pedido do usuário: "caso o usuário precise parar de estudar e
  voltar depois")*.

  **Metade já funcionava** e vale registrar por quê: o estado de cada lâmina é gravado no
  instante do clique, então `buildSession` sempre devolveu as lâminas em aprendizado pra fila,
  no horário certo. O que se perdia ao fechar a aba era (a) a configuração escolhida, (b) a
  posição na fila e (c) — o mais grave — **o registro da sessão no Meu Desempenho**, porque
  `finishSession` só rodava no clique explícito de encerrar.

  - `utils/srs.ts`: `PersistedSession` (config + filas + placar parcial), `isResumableSession`
    (janela de 24h — `RESUMABLE_SESSION_MAX_AGE_MS`; depois disso as lâminas já mudaram de
    estado e retomar a fila velha seria mentira) e `restoreSession`, que descarta id de lâmina
    apagada pela monitoria enquanto o aluno estava fora.
  - `services/flashcardsService.ts`: a sessão em andamento **pega carona na mesma escrita que
    já salvava o card** (`upsertFlashcardCardState` com `activeSession`) — retomar não custa
    nenhuma operação a mais no banco. Mais `clearActiveSession` (via `deleteField`) e
    `fetchFlashcardProgressDoc`, que devolve cards + sessão. `stripUndefined` virou recursivo:
    `rangeStart`/`newLimit` são opcionais e o Firestore recusa `undefined`.
  - `features/lab/LabQuizView.tsx`: card "Sessão interrompida" no topo do setup, com
    **Continuar de onde parei** / **Começar sessão nova**. Nos dois caminhos o que já foi
    respondido vira resultado — inclusive ao começar do zero, senão o estudo abandonado sumiria
    do histórico.
  - Verificação: `typecheck` ✅, `vitest` **105/105** (52 no motor SRS) ✅, `lint` 22
    (pré-existentes) ✅, `build` ✅.

  🟡 **Limite conhecido:** a sessão só é gravada quando o aluno responde alguma lâmina — abrir
  a sessão e fechar sem responder nada não deixa rastro (e não precisa deixar). E a retomada é
  por simulação: estudar dois baralhos em paralelo mantém uma sessão pendente em cada, o que é
  o comportamento desejado.


- [x] **6.7 — Treino focado nas lâminas que o aluno erra**
  *(concluído em 2026-08-18, a pedido do usuário: "informar ao aluno (você tem 15 cards que não
  memorizou) e dar a opção dele selecionar e treinar apenas esses")*. É o **Custom Study /
  baralho filtrado** do Anki (`prop:lapses>N`), caso de uso real de véspera de prova.

  ⚠️ **Armadilha resolvida na definição:** o usuário pediu "não lembrou **ou lembrou com
  dificuldade**", mas no modelo de 3 botões o "Lembrei com esforço" é o **Good** do Anki — o
  caminho normal de quem acertou, não um sinal de dificuldade. Filtrar por ele jogaria o
  baralho inteiro no filtro. O critério adotado é **`againCount >= 1`** ("você já marcou 'Não
  lembrei' nessa lâmina"), o mesmo que já alimenta o "Pontos Fracos" no dashboard.

  - `utils/srs.ts`: `SessionFocus = 'all' | 'difficult'`, `isDifficultCard`,
    `countDifficultCards` e o ramo focado em `buildSession`, que **ignora a data de revisão de
    propósito** — o aluno quer treinar agora o que erra, mesmo que a repetição espaçada só
    fosse cobrar aquilo semana que vem. Limiar configurável (`minAgainCount`) já no motor,
    ainda sem UI.
  - `features/lab/LabQuizView.tsx`: bloco "Você tem N lâminas que ainda não memorizou" com
    alternância **Sessão normal / Treinar só essas N**. O limite de lâminas novas some no modo
    focado (não entra lâmina inédita), e o botão de começar muda de rótulo.
  - As respostas do treino focado **contam normalmente** para o agendamento e para o resultado
    da sessão — acertar ali empurra a lâmina pra frente como em qualquer revisão.
  - Verificação: `typecheck` ✅, `vitest` **111/111** (58 no motor SRS) ✅, `lint` 22
    (pré-existentes) ✅, `build` ✅ + classes de cor conferidas no CSS de produção.

  🟡 **Não feito:** link direto do "Pontos Fracos" do dashboard para o treino focado do baralho
  correspondente (hoje o link leva pra tela de configuração do lab, onde o aluno escolhe o modo).
  Exigiria passar o foco por query param na rota.


- [x] **6.8 — Liberação de funcionalidades por unidade (N1/N2) na aba "Acessos"**
  *(concluído em 2026-08-18)*.

  ⚠️ **Achado que reescreve o item 6.4:** o usuário apontou que "o 6.4 acredito que já
  funcionava antes" — e estava certo. A aba **"Acessos"** (`AdminDisciplines.tsx`) já bloqueava
  disciplina inteira (`status`) e funcionalidades específicas (`lockedFeatures`: Teórico,
  Prática, Materiais, Referências, IA). O 6.4 foi planejado sem que essa tela fosse examinada a
  fundo — **lição: mapear o que já existe antes de desenhar substituto**. A única lacuna real
  era a que a própria UI confessava num badge: *"Aplica a N1 e N2 Simetricamente"*.

  - `utils/featureLocks.ts` + `utils/featureLocks.test.ts` (16 casos): codificação
    `"quiz"` (global/legado) vs `"quiz:N1"` (por unidade) **dentro do mesmo array
    `lockedFeatures`** — sem migração de dados, documento antigo continua significando
    exatamente o que significava. `isFeatureLocked`, `setFeatureLock`, `getFeatureLockState`.
    O caso delicado tem teste próprio: **destravar a N1 a partir de uma trava global precisa
    expandir o global na N2 antes**, senão liberar a N1 liberaria a N2 junto.
  - `services/configService.ts`: `toggleDisciplineFeature` → `setDisciplineFeatureLock`
    (disciplina, funcionalidade, escopo `N1`/`N2`/`all`, travar ou não).
  - `features/admin/components/AdminDisciplines.tsx`: o badge simétrico virou **dois botões por
    funcionalidade** (N1 e N2, verde/vermelho) nas disciplinas modulares (HABMED/IESC/UCCG). UC
    não tem unidade e mantém o botão único de antes. O rótulo da funcionalidade fica âmbar
    quando só uma das unidades está travada.
  - `views/DisciplineView.tsx`: as travas passam a ser avaliadas **contra a unidade escolhida**.
    Em disciplina modular o aluno já passou pela tela de seleção nesse ponto, então a unidade é
    conhecida; em UC ela é nula e só a trava global vale. As mensagens de bloqueio agora dizem
    em qual unidade.
  - Verificação: `typecheck` ✅, `vitest` **127/127** ✅, `lint` 22 (pré-existentes) ✅,
    `build` ✅ + classes de cor conferidas no CSS de produção.

  🟡 **Limite importante, herdado (não introduzido aqui):** esta trava é **pedagógica, não de
  segurança** — vive em `config/disciplines` e é aplicada no cliente (`DisciplineView`).
  Contraria a regra 2 do CLAUDE.md se alguém a tratar como controle de acesso real: um aluno
  com o SDK do Firebase ainda consegue ler `questions`/`materials` da unidade "bloqueada"
  direto do Firestore. Para a turma piloto isso é aceitável (o objetivo é dosar o conteúdo, não
  proteger segredo), mas **não deve ser confundido com autorização**. Fechar essa fresta é o
  que sobrou do item 6.4 original.


- [x] **6.9 — Sessão linear + "memorizado" com definição explícita (correção do 6.5/6.7)**
  *(concluído em 2026-08-18, depois de o usuário testar o 6.5 em produção)*.

  **Três achados do teste, todos procedentes:**
  1. **Bug confirmado:** "às vezes clico em Não lembrei e o card não sai do lugar". Causa exata:
     o *learn ahead* do Anki em `pickNextCard` — com a fila principal vazia, ele adiantava o
     card de aprendizado que estava por vencer, que era **o card recém-respondido**. Acontecia
     sempre que o aluno errava o último card da fila.
  2. **Não memorizados só apareciam no fim da sessão**, não em tempo real.
  3. **O modelo intra-sessão do Anki confundia.** O usuário propôs outro, mais simples: a
     sessão corre **linearmente até o fim**, e o que não foi memorizado fica numa pilha que ele
     escolhe rodar depois.

  **Modelo novo, com a definição que o usuário deu:** *"o card é memorizado a partir de quando
  o usuário clica que lembrou com facilidade"*. Então `isMemorized(state) = lastRating ===
  'easy'` — e qualquer outra resposta, **inclusive "Lembrei com esforço"**, devolve o card à
  pilha de não memorizados, exatamente como ele descreveu.

  - `utils/srs.ts`: `SrsSession` virou **fila única** (`queue`), sem `learningQueue`.
    `pickNextCard` é o primeiro da fila ou fim; `applyAnswerToSession` só remove. Saíram o
    learn-ahead e a constante `LEARN_AHEAD_LIMIT_MIN`. Entraram `isMemorized`, `isUnmemorized`,
    `countUnmemorizedCards`, `listUnmemorizedCards`; `SessionFocus` passou de `'difficult'`
    (histórico: já errou alguma vez) para `'unmemorized'` (estado atual), que é o que o usuário
    descreveu. **O agendamento entre DIAS não mudou** — `answerCard` está intacto, com os
    degraus, ease e intervalos do Anki.
  - `getSessionCounts` virou placar **ao vivo** (restantes / memorizados / por memorizar),
    alimentado por estado React em vez de ref — era o que faltava para a contagem andar em
    tempo real.
  - `features/lab/LabQuizView.tsx`: sumiu o `setInterval` que reavaliava a fila a cada segundo
    (existia só por causa do learn-ahead) e a tela de espera que ele exigia. A tela final ganhou
    a pilha "N cards ficaram por memorizar" com botão **"Estudar esses N agora"**, que fecha a
    sessão atual (gravando o resultado) e abre uma rodada só com eles.
  - `PersistedSession.queue` é opcional e `queueOf()` lê o formato antigo
    (`mainQueue`/`learningQueue`) — sessão em voo no momento do deploy não se perde.
  - Vocabulário: "lâmina" → **"card"** na interface, a pedido do usuário.
  - Verificação: `typecheck` ✅, `vitest` **125/125** ✅, `lint` 22 (pré-existentes) ✅,
    `build` ✅ + 9 classes de cor conferidas no CSS de produção.

  🟡 **Desvio consciente do Anki, decidido pelo usuário:** o Anki reinsere o card errado dentro
  da própria sessão. Aqui não — a sessão é uma passagem só, e a repetição vem da rodada focada
  logo depois. A repetição espaçada **entre dias** continua idêntica.


- [x] **6.10 — Fim do calendário: flashcards viram sistema de pilhas**
  *(concluído em 2026-08-18)*. Pedido do usuário: *"não considere dias como unidade de medida,
  um usuário pode revisar todos os cards no mesmo dia, inclusive mais de uma vez"*.

  **Consequência que define o item:** o 6.9 já tinha tirado os minutos (degraus intra-sessão).
  Tirando também os dias, **não sobra relógio nenhum para agendar nada** — e guardar `ease`/
  `intervalDays`/`dueAt` sem nunca usar seria peso morto mentindo na tela (o dashboard chegava a
  exibir "Dominadas = intervalo ≥ 21 dias"). Então a repetição espaçada saiu inteira e o modelo
  virou **pilhas, estilo Leitner** — a outra família clássica de flashcard:

  ```
  inédito ──estudou──► [ não memorizado ] ──"Lembrei fácil"──► [ memorizado ]
                              ▲                                      │
                              └──"Não lembrei" / "Lembrei com esforço"┘
  ```

  Quem decide quando revisar é o aluno: baralho inteiro ou só a pilha do que falta memorizar,
  quantas vezes quiser, no mesmo dia ou não. **Nada é excluído de uma sessão por data.**

  - `utils/srs.ts` reescrito. `SrsCardState` agora é só contadores: `reviews`, `againCount`,
    `effortCount`, `easyCount`, `lastRating`. `lastReviewedAt` permanece, mas **explicitamente
    informativo** — registrar o tempo é diferente de agendar por ele. Sumiram `phase`,
    `stepIndex`, `ease`, `intervalDays`, `dueAt`, as constantes de degrau/intervalo e o
    parâmetro `now` de `buildSession`/`getDeckCounts`/`getDeckMastery`.
  - **Migração 2→3, não descarte** (diferente do 6.5): `normalizeCardState` converte o formato
    do 6.5 preservando `reviews`, `againCount` e `lastRating` — ou seja, **a pilha em que o card
    está sobrevive**. Formato 1 não tem como ser mapeado com honestidade e vira card inédito.
  - `getDeckCounts` → inéditos / por memorizar / memorizados. `getDeckMastery` idem, sem
    "dominadas" nem "para hoje". `getWeakestCards` desempata por `effortCount` (o `ease` não
    existe mais).
  - Textos da interface auditados: sumiram "volta no dia seguinte", "o intervalo cresce
    (1 → 3 → 8 dias)", "voltam sozinhos na data certa". O box "Como funciona" agora descreve o
    modelo real.
  - Vocabulário "lâmina" → **"card"** em toda a interface, concluindo o pedido do 6.9.
  - Verificação: `typecheck` ✅, `vitest` **118/118** ✅, `lint` 22 (pré-existentes) ✅,
    `build` ✅ + classes de cor conferidas no CSS.

  🟢 **O que se perde, e por que está tudo bem:** não há mais agendamento automático de longo
  prazo. Antes o sistema trazia o card de volta sozinho depois de 3, 8, 20 dias — o mecanismo
  com evidência de retenção. Agora a iniciativa é 100% do aluno: se ele não abrir o baralho,
  nada o lembra. Isso foi levantado com o usuário duas vezes e **decidido em definitivo**
  (D12): *"cada um é responsável pelo seu desenvolvimento"*. Não é lacuna a preencher — é o
  desenho pretendido. Não reabrir.


- [x] **6.11 — Progresso não persistia em produção: rules não publicadas + falha silenciosa**
  *(concluído em 2026-08-18)*.

  🔴 **Causa raiz, e é uma falha de processo minha (Claude):** o `match
  /users/{uid}/flashcardProgress/{simId}` foi escrito no item 6.3 e testado **no emulador
  local** (`npm run test:rules`) — mas publicar `firestore.rules` em produção é **passo manual
  no console do Firebase**, e isso **nunca foi pedido ao usuário** na entrega do 6.3. Regras do
  Firestore não são recursivas: sem esse match publicado, toda leitura e escrita na subcoleção
  era **negada** em produção. O aluno estudava, a sessão funcionava inteira em memória, e o
  progresso evaporava ao sair — exatamente o sintoma relatado ("volta como se nunca tivesse
  usado").

  ⚠️ **O que fez isso durar dias sem ser notado:** os dois pontos de I/O engoliam o erro em
  `console.error`. A tela nunca reclamou. **Lição registrada: falha de gravação de progresso do
  aluno tem que ser visível na interface, não só no console.**

  - `features/lab/LabQuizView.tsx`: estado `saveError` + `SaveErrorBanner` no topo da tela de
    configuração E da sessão. Falha ao carregar avisa antes de começar ("o que você estudar
    agora pode não ser gravado"); falha ao gravar avisa na hora ("seu progresso NÃO está sendo
    salvo, avise a monitoria"). Gravação bem-sucedida limpa o aviso.
  - **Botão "Parar por aqui"** (pedido do usuário): sai da sessão **sem** contabilizá-la e
    **sem** apagar a sessão guardada — ao voltar, o card "Sessão interrompida" oferece
    continuar. Fica ao lado de "Encerrar sessão", que fecha, grava o resultado no Meu Desempenho
    e não dá para retomar. Os dois têm `title` explicando a diferença.
  - **Bug secundário corrigido:** "Começar sessão nova" contabilizava a sessão pendente mas não
    a apagava do banco — ela reaparecia como "interrompida" na visita seguinte, já contabilizada.
  - **Erro de português:** `ficou{n > 1 ? 'ram' : ''}` gerava **"ficouram"**. Plural de verbo não
    se faz concatenando sufixo — trocado por frase inteira condicional ("ficaram"/"ficou").
  - Verificação: `typecheck` ✅, `vitest` 118/118 ✅, `test:rules` ✅, `lint` 22 ✅, `build` ✅.

  ✅ **Resolvido em 2026-08-22:** o usuário publicou `firestore.rules` no console do Firebase e
  confirmou que o progresso passou a persistir. O banner de erro fica como rede de proteção
  permanente — se as regras divergirem de novo, a tela avisa em vez de fingir que salvou.

  📌 **Regra de processo que fica deste episódio:** toda alteração em `firestore.rules` só vale
  depois de **publicada no console** (ou `firebase deploy --only firestore:rules`). O
  `npm run test:rules` valida no emulador local e **não** publica nada. Quem entregar uma
  feature que dependa de regra nova tem que dizer isso em voz alta na entrega.


- [x] **6.12 — Viés na ordem da fila (modo Aleatória e Sequencial não cumpriam o rótulo)**
  *(concluído em 2026-08-22)*. Veio de uma pergunta do usuário: *"o aleatório é realmente
  aleatório ou tende a repetir?"*.

  **O `shuffle` estava correto** — Fisher-Yates sem viés, comprovado por teste novo: 12.000
  rodadas com PRNG determinístico, desvio máximo de 4,37% (3σ ≈ 4,7%). *(Vale registrar que o
  código anterior ao 6.5 usava `sort(() => Math.random() - 0.5)`, que é enviesado de verdade —
  se a percepção do usuário vinha de antes, procedia.)*

  **O viés estava na montagem da fila:** `buildSession` embaralhava já vistos e inéditos em
  grupos **separados** e concatenava. Consequências, as duas contrariando o rótulo na tela:
  - "Aleatória" sempre começava por card já visto — a ordem variava dentro de cada bloco, mas a
    estrutura era fixa, que é justamente o que se percebe como "repete".
  - "Sequencial" promete *"ordem cadastrada"* e jogava os já vistos para a frente.

  A separação em grupos agora serve **só** para aplicar o limite de inéditos; a ordem final é
  decidida sobre o conjunto inteiro. Dois testes novos: distribuição do Fisher-Yates e prova de
  que o modo aleatório não separa em blocos.

  Verificação: `typecheck` ✅, `vitest` **120/120** ✅, `lint` 22 ✅, `build` ✅.


- [x] **6.13 — Trava de regressão para o `content` do Tailwind**
  *(concluído em 2026-08-22; decisão delegada pelo usuário: "a decisão é sua")*.

  **Varredura visual descartada, com motivo:** corrigir o `content` no commit `deb2a85` já
  regenerou *todas* as classes de `features/` e `routes/` — não sobrou nada quebrado para
  procurar. Uma varredura só acharia gambiarras feitas para contornar cor sumida, e não há sinal
  disso. Verificação feita no lugar: **nenhum arquivo com `className` está fora dos globs
  escaneados hoje**.

  **O que foi feito, porque o risco é futuro:** `tailwind.config.test.ts` percorre o repositório
  atrás de arquivos com `className` e falha se algum estiver fora do `content` — criar uma pasta
  nova de componentes e esquecer de declará-la reintroduziria o mesmo bug silencioso.
  A trava foi **verificada falhando**: removendo `features/**` do config, o teste quebra e lista
  os 20+ arquivos afetados. Um segundo caso garante que o teste não passa por não ter varrido
  nada.

  Verificação: `typecheck` ✅, `vitest` **122/122** (10 arquivos) ✅, `lint` 22 ✅.


- [x] **6.14 — Classificação de Materiais por Tema**
  *(concluído em 2026-08-22)*. Veio de o usuário abrir a aba "Temas/Eixos" e perguntar se a
  classificação seria tema+subtema ou 2 temas — na verdade a dúvida era sobre 6.1 (Área/Subárea
  de Conhecimento, dois eixos independentes sem cascata, só em `Question`). Ao investigar, achado
  o problema real: **Materiais (`materials`, tipado como `Summary`) não tinha nenhuma
  classificação temática** — só `disciplineId` + `unit` (N1/N2) + `type`, sem jeito de achar um
  material específico numa disciplina com muito conteúdo.

  **Decisão (com exemplos concretos antes de escolher):** só **Tema por disciplina** agora —
  reaproveita a mesma lista de `SimulationInfo.themes` que `Question.theme` já usa, gerenciada em
  "Temas/Eixos". **Área/Subárea de Conhecimento (transversal) ficou de fora deliberadamente**:
  hoje não existe nenhuma tela que busca *nada* por Área/Subárea fora do Simulado Teórico — pra
  Materiais esse eixo só valeria a pena junto de uma futura busca cross-disciplina, que não foi
  pedida. Reavaliar se um dia existir essa tela.

  **Modelo**: `Summary.theme?: string` (opcional — várias disciplinas ainda têm `themes: []`
  vazio, então exigir travaria a publicação). `NewMaterialMeta.theme?: string` em
  `materialsService.ts`; os campos `theme` só entram no objeto gravado quando preenchidos
  (`...(theme ? { theme } : {})`) porque o SDK do Firestore rejeita valor `undefined` explícito.

  **Admin** (`AdminMaterials.tsx`): dropdown de Tema no formulário de publicação (só aparece se a
  disciplina escolhida tem `themes` cadastrados; reseta ao trocar de disciplina) + filtro por Tema
  na listagem (só aparece com disciplina filtrada) + Tema exibido em cada item.

  **Aluno** (`SummariesListView.tsx`): mesmo dropdown opcional no formulário "Contribuir" +
  filtro por Tema ao lado da busca + badge do Tema em cada material da lista.

  Sem mudança em `firestore.rules` — a regra de `materials/{id}` já era `create: if isSignedIn()`
  sem validação de campo, então um campo opcional a mais não muda a superfície de acesso.

  Verificação: `typecheck` ✅, `vitest` **122/122** ✅, `lint` 22 ✅ (mesmos pré-existentes),
  `build` ✅.


- [x] **6.15 — Trava por tipo de simulador em `/simulators` (aba "Acessos")**
  *(concluído em 2026-09-17)*. Pedido do usuário: controlar o acesso aos simuladores acessados
  independente de login. Investigação mostrou que `/simulators` e `/simulators/teorico` já são só
  telas de **navegação** (menu de tipos/áreas, D6) — configurar/executar de fato já cai em
  `<ProtectedRoute>`. Perguntado ao usuário o que "controlar acesso" deveria significar: opção
  escolhida foi **manter o menu público, mas travar tipos específicos** (Paciente Virtual, OSCE
  RPG, OSCE Estático, os 4 Labs) via toggle no admin — não fechar o D6 inteiro.

  **Desenho (mesmo padrão D6-style de `config/areasConhecimento`/`subareasConhecimento`):**
  `config/simulatorAccess` = `{ [slug]: boolean }`, leitura pública (precisa aparecer
  bloqueado/liberado pra visitante deslogado em `/simulators`), escrita só admin. Chave = `slug`
  de `AVAILABLE_SIMULATOR_TYPES` (`features/simulators/simulatorTypesConfig.tsx`). Ausência de
  chave = liberado, mesmo padrão "ausente = destravado" de `utils/featureLocks.ts`.

  - `types.ts`: `SimulatorLocks = Record<string, boolean>`.
  - `firestore.rules`: `match /config/simulatorAccess { allow read: if true; allow write: if
    isAdmin(); }` — mesma exceção pública das duas de cima, mesmo motivo (nenhum dado sensível,
    só booleano por slug).
  - `services/configService.ts`: `subscribeToSimulatorAccess`, `setSimulatorLocked` (`setDoc`
    com `merge: true` — doc pode não existir ainda no primeiro toggle).
  - `hooks/useAppConfig.ts` / `contexts/DataContext.tsx`: `simulatorLocks` exposto igual aos
    outros dados estruturais públicos, mesmo padrão defensivo de erro (visitante lê de qualquer
    forma, mas o `onError` não derruba a tela caso algo mude).
  - `views/SimulatorsView.tsx`: card do tipo travado vira cinza/grayscale com badge "Bloqueado"
    (mesmo visual dos "Em breve") e para de navegar ao clicar.
  - `routes/AppRoutes.tsx` (`TypeDisciplineListFlow`): a trava também vale pra **acesso direto por
    URL** — aluno logado que digite `/simulators/osce-rpg` de cabeça cai na mesma tela vazia
    ("Este simulador está temporariamente bloqueado pela monitoria"), sem disparar a busca de
    disciplinas/estações. Sem isso a trava do menu seria só cosmética pra quem já sabe a rota.
  - `features/simulators/FilteredDisciplineListView.tsx`: ganhou `emptyMessage?: string` opcional
    (antes o texto do estado vazio era fixo) — reaproveitado pro aviso de bloqueio em vez de criar
    um componente novo só pra isso.
  - `features/admin/components/AdminSimulatorAccess.tsx` (novo): grade de toggles, um por tipo de
    `AVAILABLE_SIMULATOR_TYPES`, renderizado no topo da aba "Acessos" do admin (`AdminView.tsx`),
    antes de `AdminDisciplines` — mesma aba, mas granularidade diferente (por tipo global, não por
    disciplina).
  - `scripts/test-firestore-rules.mjs`: 4 casos novos (visitante lê ✅, visitante escreve ❌, aluno
    escreve ❌, admin escreve ✅), mesmo formato dos casos de área/subárea.

  ⚠️ **Mesma ressalva de sempre (herdada, não nova):** é trava de **curadoria de UI**, igual ao
  6.8 — não é Security Rule de conteúdo. Um aluno logado com o SDK do Firebase ainda lê
  `osceStations`/`labSimulations` da disciplina por trás de um tipo "bloqueado" direto do
  Firestore; o que a trava garante é que a navegação normal do app (menu e URL direta da rota de
  simulador) não chega lá. Suficiente pro objetivo (curar o que a turma piloto vê agora), não deve
  ser tratado como controle de acesso real caso o conteúdo vire sensível (prova, gabarito).

  🔴 **Pendência de sempre para regra nova em `firestore.rules`:** publicar a regra atualizada no
  Firebase Console → Firestore Database → Regras antes que o toggle tenha efeito em produção —
  `npm run test:rules` já validou a lógica no emulador (39/39), mas não substitui a publicação.

  Verificação: `typecheck` ✅, `vitest` **137/137** ✅, `lint` 22 ✅ (mesmos pré-existentes,
  nenhum novo), `test:rules` **39/39** ✅ (emulador), `build` ✅.


- [x] **6.16 — OSCE (Estático/RPG/Paciente Virtual) roda sem login, de ponta a ponta**
  *(concluído em 2026-09-17, mesma sessão do 6.15)*. Pedido do usuário logo depois do 6.15: ao
  testar em aba anônima, o clique num card de OSCE em `/simulators` pedia login — comportamento
  esperado até então (D6: só o *menu* era público, configurar/executar sempre exigiu conta).
  Perguntado explicitamente: **os 3 modos de OSCE devem ficar 100% públicos** (sem login em
  nenhuma etapa), pra qualquer disciplina, mesmo sabendo que isso tira o rastro de quem rodou o
  caso (D9 já tornava isso irrelevante pra nota — OSCE nunca contou resultado). Confirmado.

  **Diferente do 6.15**: aquele item travava/destrava por tipo, mantendo o D6 original intacto
  (menu público, execução sempre logada). Este item **reabre o D6 pros 3 modos de OSCE**
  especificamente — Lab continua exigindo login normalmente, sem mudança.

  - `routes/AppRoutes.tsx`: `<ProtectedRoute>` removido de `/disciplina/:id/osce`,
    `/disciplina/:id/osce/configurar/:mode` e `/disciplina/:id/osce/estacao/:stationId` — vale
    pra QUALQUER entrada nessas URLs, não só via `/simulators` (a rota não sabe como o visitante
    chegou nela). `/simulators/:typeSlug` deixou de ter `<ProtectedRoute>` na `<Route>`; a trava
    agora mora **dentro** de `TypeDisciplineListFlow` (`config.source === 'lab' ?
    <ProtectedRoute>... : ...`), porque o mesmo path serve tipos OSCE (públicos) e Lab
    (continuam logados) — não dá pra decidir isso só pelo padrão da URL.
  - `firestore.rules`: `osceStations` virou `allow read: if true` (era `isSignedIn()`).
    `config/disciplines` ganhou a mesma exceção pública de `areasConhecimento`/
    `subareasConhecimento`/`simulatorAccess` — **necessário**, não cosmético: sem isso,
    `OsceModeFlow`/`OsceSetupFlow` (que fazem `disciplines.find(d => d.id === disciplineId)`)
    cairiam no fallback estático de `data/disciplines.ts` pra visitante deslogado, e uma
    disciplina cadastrada depois desse seed simplesmente não apareceria — bug silencioso, não
    crash. `questions` **não mudou** (Simulado Teórico continua exigindo login).
  - Nenhuma mudança nos componentes de OSCE (`OsceView`/`DynamicOsceView`/`OsceAIView`): já não
    usam `currentUser` diretamente, e o único ponto que usava (`onSaveResult` em
    `OsceExecFlow`) já era condicionado a `if (currentUser)` — anônimo simplesmente não salva
    nada, sem crashar (mesmo efeito prático que D9 já garantia pra aluno logado).
  - `features/simulators/simulatorTypesConfig.tsx`: comentário novo deixando explícito que
    `source: 'osce'` = sem login e `source: 'lab'` = login obrigatório, e que mudar o `source`
    de um tipo muda essa exigência automaticamente (não é só metadado visual).
  - `scripts/test-firestore-rules.mjs`: casos novos para `config/disciplines` e `osceStations`
    (visitante lê ✅ os dois / escreve ❌; aluno não escreve; admin escreve) + 2 casos novos
    confirmando que `questions` **continua** exigindo login (regressão do que não devia mudar).

  ⚠️ **Nota de risco aceita, não escondida:** `/api/chat` (usado pelo Paciente Virtual) já não
  tinha verificação de autenticação nenhuma antes desta mudança — só rate limit por IP (ver
  seção "Lições que já custaram um incidente" do `CLAUDE.md`). Abrir o frontend não piora a
  exposição real da API Gemini, só alinha a UI com o que já era verdade no backend. Continua
  valendo o alerta de sempre: rate limiting por IP é mitigação de custo, não controle de acesso.

  **Verificado em navegador anônimo (Playwright, `npm run dev` local contra o Firebase de
  produção, rules ainda não publicadas nesta sessão):** `/simulators`, `/simulators/osce-estatico`
  e `/disciplina/hm1/osce/configurar/static` abrem sem tela de login (com a permissão ainda
  negada em produção, caem no estado vazio "nenhuma disciplina/estação", nunca em crash ou tela
  de login — confirma que o `.catch()` de sempre segura o golpe até a regra ser publicada).
  `/simulators/lab-anatomia` continua pedindo login normalmente, sem regressão.

  🔴 **Mesma pendência do 6.15, agora crítica pro conteúdo aparecer de verdade:** publicar
  `firestore.rules` no Firebase Console antes que o teste acima passe a mostrar disciplinas/
  estações reais em vez do estado vazio.

  Verificação: `typecheck` ✅, `vitest` **137/137** ✅, `lint` 22 ✅ (mesmos pré-existentes,
  nenhum novo), `test:rules` **49/49** ✅ (emulador), `build` ✅, smoke test Playwright anônimo ✅
  (ver acima).

- [x] **6.17 — Estações OSCE da HM1/N1 (Biossegurança + Sinais Vitais) e melhorias no motor**
  *(planejado e aprovado em 2026-10-10)* — ✅ **concluído** (marcado em 2026-12-01; no ar desde
  2026-10-12: motor estático novo, RPG Guiado, 33 estáticas + 21 casos guiados importados —
  commit `5a0ac91`). Pontas soltas, sem bloquear: ordem das posições na PA em várias posições
  (aguarda as professoras) e a Fase 3 opcional. Ponto de partida: os 2 roteiros
  de aula prática da N1 enviados pelo usuário (Biossegurança/Prevenção de IRAS/EPI e Sinais
  Vitais). Objetivo: estações **estáticas** e **RPG** no Luna MedClass.

  **Decisões do usuário (fechadas, não reabrir):**
  - **Avalia-se só a técnica.** Nesta unidade o aluno não toma decisão clínica sobre o caso.
  - **O caso se apresenta como OSCE e diz qual ação realizar** (ex.: "paciente em precaução
    para aerossóis — realize a paramentação para entrar no quarto"). O contexto do caso
    define o EPI: com ou sem touca, luva de procedimento ou cirúrgica, máscara cirúrgica ou
    PFF2/N95. O aluno precisa saber os itens certos e a ordem.
  - **Ordem: exatamente a do roteiro.** Em contato/gotículas/aerossóis, a sequência é a ordem
    geral do roteiro aplicada aos EPIs que o próprio roteiro lista para cada precaução.
  - **Conteúdo exclusivamente e detalhadamente como está no roteiro.** Nada de fonte externa.
    Ficam de fora (não estão no roteiro): paramentação cirúrgica completa (degermação, capote
    estéril), passo a passo de aferição de temperatura, sequência de posições na hipotensão
    postural, local de retirada da PFF2.
  - **Os momentos de higienização das mãos entram na paramentação e na desparamentação** como
    passos da sequência (como o roteiro já faz: antes de paramentar; após retirar luvas; após
    retirar avental; higienização final). Os "5 momentos" não viram estação estática própria
    (dizem *quando* higienizar, não uma sequência de execução).
  - **Ordem de execução:** Fase 1 → conteúdo estático → Fase 2 → conteúdo RPG → Fase 3.
  - Unidade dos dois temas: **N1** (informado pelo usuário; o seed antigo de
    `data/disciplines.ts` tinha Sinais Vitais em N2 — vale o que o usuário disse).

  **Diagnóstico do motor atual (lido no código em 2026-10-10):**
  - Estático (`features/osce/OsceView.tsx`): a nuvem de ações aparece **na ordem do JSON, sem
    embaralhar** — quem cadastra precisa embaralhar e calcular `correctOrderIndices` à mão.
  - Pontuação (`utils/osceScoring.ts`): bônus só para **posição exata** — um passo esquecido
    joga todos os seguintes para "fora de sequência".
  - Resultado não aponta **passos omitidos** nem explica **por que** um passo está errado.
  - `tip` e `setting` são cadastrados mas **nenhuma tela os mostra**.
  - RPG (`DynamicOsceView.tsx` + `services/aiService.ts:generateFinalFeedback`): o avaliador
    final recebe só histórico + título — **"passos esperados" e nota são inventados pela IA**,
    podendo contradizer o roteiro. `feedbackText` e `isFatalError` das transições **nunca são
    usados**. Monitor de sinais vitais sempre presente e auto-conecta quando o aluno digita
    "pressão" — numa estação de SSVV **revelaria os valores a aferir**. Tela final com "óbito".
  - Cadastro (`features/admin/components/AdminOsce.tsx`): prévia mostra só a contagem, sem
    validação; **sem edição** (apagar + reimportar, e reimportar duplica porque o id é
    `osce_${Date.now()}`); tema/unidade/modo fixos por arquivo.

  **Fase 1 — cadastro + motor estático** (pré-requisito do conteúdo):
  1. Formato de autoria sem índices: `steps` (ordem certa, cada um com `why` e `critical`
     opcional) + `distractors` (cada um com `why`). O sistema monta a nuvem e **embaralha a cada
     tentativa**. Formato antigo (`actionCloud`/`correctOrderIndices`) continua aceito.
  2. **Passo repetido** (ex.: "Higienizar as mãos" 3× na desparamentação): a ação pode ser
     escolhida mais de uma vez e a correção compara pelo passo, não pelo índice do botão.
  3. `slug` por estação → reimportar **atualiza** em vez de duplicar.
  4. Prévia real com validação por estação; `theme`/`unit` opcionais por estação no JSON.
  5. Pontuação por **ordem relativa** (um esquecimento não derruba os seguintes) + **passos
     críticos** destacados. Regra pura em `utils/osceScoring.ts` com teste. **Decisão do
     usuário (2026-10-10): passo crítico esquecido só é destacado em vermelho, sem limitar nem
     zerar a nota** (vale como qualquer outro passo na conta).
  6. Resultado didático: passos omitidos, "por quê" de cada acerto/erro, `setting` e `tip`
     visíveis.
  Impacto: a nova pontuação vale também para estações estáticas já cadastradas (baixo
  impacto — D9, OSCE não grava resultado).

  ✅ **Fase 1 implementada em 2026-10-10** (branch `feat/osce-fase1-cadastro-estatico`):
  - `types.ts`: `StaticOsceStep`/`StaticOsceDistractor`; `steps`/`distractors`/`slug` em
    `StaticOsceStation` (`actionCloud`/`correctOrderIndices` viraram opcionais, só lidos no
    formato antigo); `slug` também em `DynamicOsceStation`.
  - `utils/osceScoring.ts` reescrito: compara por texto do passo, ordem relativa por LCS,
    devolve status de cada ação (`in-order`/`out-of-order`/`wrong`) e posições omitidas. No
    empate, a **primeira** vez que o aluno faz um passo é a que conta; a repetição vira erro.
  - `utils/osceStation.ts` (novo): `normalizeStaticStation` (converte o formato antigo),
    `buildActionCloud` (um botão por ação distinta, embaralhado), `explanationFor`.
  - `utils/osceImport.ts` (novo): leitura + validação do JSON que antes vivia como closure em
    `AdminOsce.tsx` — slug (formato e repetição no arquivo), tema/unidade por estação,
    passo × distrator duplicado, índice fora da nuvem (formato antigo), fase inicial/transições
    (RPG/IA), marca "vai atualizar" quando o slug já existe no banco.
  - `services/osceService.ts`: `addOsceStations` → `saveOsceStations` (com slug, `setDoc` com o
    slug como id do documento — reimportar atualiza e a URL da estação não muda).
  - `AdminOsce.tsx`: prévia por estação (erros em vermelho, avisos em âmbar, gabarito
    expansível, selo Nova/Atualiza), confirmar bloqueado se houver erro, tema da tela virou
    "tema padrão" opcional, botão "Baixar modelo de estação estática", erro de gravação agora
    aparece para o admin (antes era engolido e o alerta dizia "sucesso" mesmo assim).
  - `OsceView.tsx`: nuvem embaralhada; botões nunca desabilitam (passo repetível sem entregar
    quais se repetem; contador ×N no botão); remoção por posição; `setting` no painel do caso;
    resultado com "por quê" de cada ação, "repetição desnecessária", passos esquecidos,
    bloco vermelho de passos críticos esquecidos (sem mexer na nota), `tip` e gabarito com
    "por quê" e selo "crítico".
  - Verificado: `typecheck` ✅, `vitest` **177/177** ✅ (35 novos/reescritos em
    `osceScoring`/`osceStation`/`osceImport`), `lint` 22 ✅ (nenhum novo), `build` ✅. Smoke test
    Playwright local contra a estação antiga real `osce_1775182655551_0` (hm1, "Técnica de
    Aferição da PA", formato antigo): abre, nuvem embaralhada, repetição/distrator/fora de
    ordem/omissões classificados certo, nota conferida à mão (2,7), sem erro de JS.
  - Não testado ao vivo: a importação em si (exige conta admin) — coberta pelos testes de
    `osceImport` e pelo tipo; validar no primeiro upload real do conteúdo.

  🟡 **Conteúdo estático em revisão docente (2026-10-10).** Fonte única do conteúdo:
  `conteudo/osce-hm1-n1/estacoes.mjs` (cada passo/distrator com origem `R` = roteiro ou
  `D` = derivado, a validar). Gerado a partir dela o Word
  `Documents/Estacoes-OSCE-HM1-N1-revisao-docente.docx` (fora do repo), enviado pelo usuário
  às professoras. 24 estações: B01–B02 (higiene das mãos), P1–P8 (paramentação: touca ×
  máscara × luva), D1–D4 (desparamentação: touca × máscara), C1–C3 (contato/gotículas/
  aerossóis, entrar e sair), L1–L2 (luvas), S01–S05 (preparo, pulso+respiração, PA sentado,
  PA gestante, sequência completa). 9 perguntas abertas às professoras na seção "Pontos para
  decisão" do documento. **Ajuste de desenho:** não há estação de pulso com ritmo regular —
  multiplicar 30 s × 2 é opcional no roteiro ("pode-se"), e uma sequência fixa puniria quem
  contasse o minuto inteiro; ficou só a variação com alteração de ritmo (1 minuto obrigatório).
  Próximo passo: incorporar o retorno das professoras em `estacoes.mjs` e gerar os JSON de
  importação no formato da Fase 1.

  🚀 **Lote 1 publicado antes da revisão (pedido do usuário, 2026-10-10):** "deixar já
  disponível o que estiver de acordo com os roteiros". Critério (documentado em
  `conteudo/osce-hm1-n1/gerar-json.mjs`): só estações com a sequência inteira do roteiro e que
  não dependem de pergunta aberta → **13 estações**: B01, B02, D1–D4, L1, L2, S01–S05. Fora
  até a resposta: P1–P8 (perguntas 3–5) e C1–C3 (pergunta 6). No lote, sem marca de "crítico"
  (pergunta 1) e sem itens `pendente` (único: distrator "decúbito lateral direito" em S04).
  Distratores D entram quando negam diretamente uma frase do roteiro.
  - Temas usados: **nomes de produção** da HM1 — "Biossegurança e Controle de IRAS" e "Sinais
    Vitais" (o seed de `data/disciplines.ts` tem outros nomes; a importação valida contra a
    config ao vivo). N1 da HM1 está liberada (travas só em N2) e nenhum tipo de OSCE está
    travado em `config/simulatorAccess` — conferido via REST público em 2026-10-10.
  - `node conteudo/osce-hm1-n1/gerar-json.mjs` gera `lote-1.json` (slugs `hm1-n1-<código>`:
    reimportar depois da revisão **atualiza** as mesmas estações). `lote-1.test.ts` valida o
    arquivo com o mesmo `parseOsceImport` da tela; `features/osce/OsceView.test.tsx` roda D1 e
    B01 do lote no player (nota 10 com as 3 higienizações; distrator com o porquê).
  - `eslint.config.js`: `conteudo/**/*.mjs` ganhou globals de Node (como `scripts/`).
  - ✅ **Importado pelo usuário em 2026-10-10** via Admin → OSCE (importação pela tela, não
    por script: escrita exige o Custom Claim de admin). Conferido via REST: as 13 estações
    `hm1-n1-*` no banco com modo/disciplina/unidade/tema/contagens certos. Smoke test anônimo
    em produção: a tela de configuração mostra Sinais Vitais (5) e Biossegurança e Controle
    de IRAS (8) e o Caso Surpresa sorteia entre as 13; a estação D1 feita na ordem do roteiro
    dá nota 10, sem erro de JS. ⚠️ Depois da importação o banco ficou só com essas 13 — as 3
    estações antigas (incl. "Técnica de Aferição da PA", tema "Testes") não existem mais;
    perguntado ao usuário se a exclusão foi intencional. **Confirmado: foi o próprio usuário
    que apagou as 3 antigas.**

  📝 **Fluxo de revisão mudou (2026-10-10):** o usuário **revisa primeiro, estação por
  estação, sem esperar as professoras** ("não posso ficar esperando o professor"), e só
  depois envia a elas. Gerado **um .docx por estação** (24, em
  `Documents/Estacoes OSCE HM1 N1 - revisao/`, pastas por tema): cada arquivo traz status
  (publicada/aguardando), o que o aluno lê, gabarito com porquê e origem, distratores (os
  `pendente` marcados "não publicado"), dica, só os pontos de revisão que valem para ela e
  campo de parecer. Gerador: `conteudo/osce-hm1-n1/gerar-word.mjs` (`npm install --no-save
  docx` antes). Próximo passo: ler as correções do usuário nos .docx, aplicar em
  `estacoes.mjs`, regenerar o JSON e liberar o lote 2 com o que ele aprovar.

  🔁 **Revisão 2 do conteúdo (2026-10-10), retorno geral do usuário:** (1) casos "muito
  sucintos" → reescritos como enunciado de OSCE (ambiente com o material disponível, paciente
  fictício, contexto e instrução ao candidato, incluindo "o que você não precisa fazer"); (2)
  "poucos distratores" → de 0–4 para **4–12 por estação**, sempre ancorados numa frase do
  roteiro (negação, tempo/medida trocados, técnica de outra seção, item do EPI errado para o
  caso); (3) **variáveis de Sinais Vitais que o próprio roteiro cita** → 6 estações novas:
  S06 (pulso sem alteração de ritmo — passo aceita 1 min ou 30 s×2, para não punir a contagem
  opcional), S07 (ruídos de difícil percepção → aumentar o ângulo braço/tórax), S08–S10 (PA em
  várias posições: idoso/primeira avaliação, controle de terapêutica, suspeita de hipotensão
  postural) e S11 (sequência completa em paciente **inconsciente** — roteiro: mesma técnica);
  (4) "siga exatamente o roteiro" → o que o roteiro NÃO traz ficou de fora (tempos de espera
  e valores de queda da pressão ortostática, artéria do pulso no inconsciente) e virou
  pergunta nos "Pontos para revisar" de cada Word.
  - **Pendência de decisão do usuário/professores:** a **ordem das posições** em S08–S10
    (sentado → em pé) é derivada (origem D) — o roteiro manda medir "nas várias posições" sem
    definir ordem. Idem a posição "deitada", que o roteiro cita e não foi coberta.
  - Arquivos: `estacoes.mjs` (fonte), `todas.json` (as 30, só validação — `todas.test.ts` exige
    ≥4 distratores, enunciado completo, sem erro de importação), `lote-1.json` (as 13 já no ar,
    **conteúdo revisado**: reimportar ATUALIZA no lugar), `publicadas.json` (slugs no banco de
    produção — atualizar a cada importação; o Word usa para o status "JÁ NO AR (versão
    anterior)" × "AINDA NÃO PUBLICADA").
  - Word da revisão 2 em `Documents/Estacoes OSCE HM1 N1 - revisao v2/` (30 arquivos). A pasta
    `... - revisao` (v1) **não foi tocada**: o usuário já tinha o S03 aberto no Word.
  - **A versão revisada das 13 ainda NÃO está em produção** — só entra quando o usuário
    reimportar `lote-1.json` depois de revisar os Word.

  🔁 **Revisão 3 (2026-10-10) — substitui os pontos acima onde divergirem:**
  - **Distratores: 4 a 6 por estação** (o usuário: "12 são muitos"). Sobram os erros mais
    plausíveis; PA usa um banco nomeado (`PA` em `estacoes.mjs`) e cada estação escolhe os seus.
    `todas.test.ts` trava o intervalo.
  - **Paciente inconsciente (S11): pulso na artéria CARÓTIDA** (o usuário escreveu "jugular";
    a jugular é veia, não sítio de pulso — dito a ele). A veia jugular virou **distrator**.
    O roteiro lista a carotídea entre as principais artérias (p. 2) mas não diz qual usar no
    inconsciente → passo com origem D. Caso reescrito para dizer que a equipe médica **já
    avaliou** o paciente (não é parada/BLS — isso é a Unidade 3).
  - **O usuário apagou TODAS as estações do site** (banco com 0 estações, conferido via REST) e
    liberou recriar JSON e Word. Por isso a ideia de "lote 1" acabou: `lote-1.json` e
    `lote-1.test.ts` foram removidos; agora há **um único `todas.json` (30 estações)**, gerado
    por `gerar-json.mjs`, a importar só depois da revisão dele. `publicadas.json` = `[]`.
    O teste do player (`OsceView.test.tsx`) passou a ler `todas.json`.
  - ✅ **Pronto para importar (2026-10-10, pedido "deixe tudo pronto"):** pasta
    `Documents/OSCE-HM1-N1-PARA-IMPORTAR/` com `1-IMPORTAR-ESTE-todas-as-30-estacoes.json`,
    `alternativa-por-tema/` (Biossegurança 19 + Sinais Vitais 11) e `LEIA-ME.txt` (passo a passo
    do Admin → OSCE → Estático → 1º período → HM1 → N1). Verificado: (a) os 3 arquivos passam no
    `parseOsceImport` **contra os temas reais lidos do Firestore de produção** (0 erros, 0
    avisos); (b) HM1/N1 liberada (travas só na N2) e nenhum simulador de OSCE trancado em
    `config/simulatorAccess`; (c) **as 30 estações rodam no player** — fazer o gabarito na ordem
    dá 10 e nenhum passo esquecido (`OsceView.test.tsx`, 32 testes; pega também botão duplicado
    na nuvem). `gerar-json.mjs` agora também grava `biosseguranca.json` e `sinais-vitais.json`.
    Total: 217 testes. **Pendência única:** o usuário importar (escrita exige Custom Claim de
    admin) e testar uma estação de cada tema como aluno.
  - ⚠️ **Armadilha de leitura já pisada:** Python no Windows lê `sys.stdin` em cp1252 — ao
    consultar o Firestore por REST, gravar a resposta com `curl -o` e abrir com
    `encoding='utf-8'`. Lendo do stdin, o "ç" vira "Ã§" e o tema parece "não existir" (alarme
    falso que apareceu nesta etapa).
  - Word da revisão 3 em `Documents/Estacoes OSCE HM1 N1 - revisao v3/` (30). As pastas v1 e v2
    ficaram como estavam. O JSON a importar depois está em
    `Documents/OSCE-HM1-N1-todas-para-importar-APOS-REVISAO.json`; o antigo
    `OSCE-HM1-N1-lote-1.json` foi renomeado para `OBSOLETO-...` (versão fraca, para ninguém
    importar por engano).

  **Fase 2 — RPG de técnica** *(plano original, SUBSTITUÍDO em 2026-10-10 — ver "RPG guiado"
  abaixo)*: gabarito e nota vindos da estação (IA só comenta; nota = fases cumpridas − erros
  críticos); `feedbackText`/`isFatalError` passam a valer; monitor opcional por estação; tela
  final sem "óbito" em estações de técnica. O RPG por texto livre com IA **continua existindo
  como está** (modo `rpg`), mas não é usado para a técnica da HM1.

  🎮 **RPG guiado (Fase 2 redefinida, 2026-10-10)** — decisão do usuário via `AskUserQuestion`,
  depois de eu apontar 4 limites do motor com IA (a IA inventa gabarito e nota; custo por ação
  com OSCE público e `/api/chat` sem autenticação — CLAUDE.md; o monitor auto-conecta e revela os
  valores que o aluno deveria aferir; `feedbackText`/`isFatalError` nunca usados + tela de
  "óbito"):
  - **Escolhas guiadas por etapa, sem IA.** A cada cena o aluno escolhe entre 4 a 6 condutas
    (embaralhadas). Errou → vê a **consequência narrada**, a opção trava, escolhe de novo; só
    acerta para avançar. Nota: 1 por cena de primeira, 0,5 na segunda tentativa, 0 da terceira
    (`utils/guidedScoring.ts`). Gratuito, previsível e seguro com acesso público.
  - Elementos de realismo escolhidos: **consequência do erro narrada**, **valores aferidos
    revelados só depois da técnica correta** (painel "Aferições") e **diálogo com o paciente**
    (balão de fala). **Não escolhidos:** intercorrências no meio da técnica — por isso ficaram de
    fora os casos "ruídos de difícil percepção" e "ritmo alterado" que eu havia proposto.
  - **Código:** `types.ts` (`GuidedOsceStation`, `mode: 'guided'`), `utils/guidedScoring.ts`,
    `utils/guidedStation.ts`, `utils/osceImport.ts` (modo `guided`: cenas, ≥1 certa e ≥1 errada,
    feedback em toda opção, textos únicos, aviso fora de 4 a 6 opções),
    `features/osce/GuidedRpgView.tsx` (cena, balão, consequência, painel de aferições, revisão
    cena a cena; rola até a consequência no celular), encaixe em `routes/AppRoutes.tsx`
    (despacho), `OsceSetupView` (lista do RPG inclui `guided`, selo "RPG Guiado"),
    `simulatorTypesConfig.tsx` (`stationModeMatchesType`: o tipo RPG de `/simulators` casa
    `rpg` e `guided`) e `AdminOsce.tsx` (4º modo "RPG Guiado", modelo baixável, prévia com
    cenas e valores revelados).
  - **8 casos** (`conteudo/osce-hm1-n1/rpg.mjs` → `rpg.json`): R1 aerossóis, R2 contato
    (exame físico + estetoscópio exclusivo), R3 gotículas, R4 desparamentação com consequência
    (variação com touca + PFF2), R5 sinais vitais completos (valores revelados), R6 PA e o
    **hiato auscultatório** (pular o palpatório subestima a PAS — Imagem 1), R7 PA em gestante,
    R8 sinais vitais no paciente inconsciente (pulso na **carótida**; jugular é opção errada).
    Valores aferidos e nomes são fictícios e coerentes entre as cenas; nada é classificado.
  - **Verificado:** `typecheck`, `vitest` (inclui `rpg.test.tsx`: os 8 casos validam com o
    parser da importação, 0 erros e 0 avisos; acertar tudo dá 10; errar uma vez por cena dá 5;
    valores só revelados em cena com conduta certa), `lint` 22 (nenhum novo), `build`; captura de
    tela no computador e no celular; as rotas `/simulators`, `/simulators/osce-rpg`,
    `/simulators/osce-estatico`, `/disciplina/hm1/osce` e `.../configurar/{rpg,static}` abrem sem
    erro de JS e sem login. Descoberto na captura e corrigido: aspas duplicadas na fala do
    paciente (o componente adicionava aspas e o texto já as trazia).
  - **Pendências:** (1) o usuário revisa os Word (`Documents/Casos RPG HM1 N1 - revisao/`) e
    depois importa `rpg.json` em Admin → OSCE → **RPG Guiado** — exige o deploy do código novo;
    (2) **ordem das posições** em pressão em várias posições segue pendente (sem RPG para ela);
    (3) decidir se as variações de desparamentação (sem touca / máscara cirúrgica) ganham RPG.
  - 🔍 **Auditoria de cobertura dos 2 roteiros (2026-10-11)** — o usuário perguntou se a
    quantidade (30 estáticas × 8 RPG) abrangia tudo. Resultado: a TÉCNICA estava quase toda
    coberta; lacunas reais: **precaução padrão com descarte de perfurocortantes** (Biossegurança
    p. 5 e 7) e **os 5 momentos da higiene das mãos** (p. 2, só implícitos na paramentação); e
    **RPG** inexistente para higiene das mãos e luvas. **Fora por decisão do usuário (só
    técnica):** IRAS (definição e critérios), definição de biossegurança, tabela de EPI,
    classificação de temperatura e de PA (Imagem 2), termos da respiração. **Fora por falta de
    técnica no roteiro:** temperatura passo a passo. Sugestão registrada: o conteúdo conceitual
    vai para o **Simulado Teórico** (o usuário não escolheu montar o banco agora).
  - ➕ **Revisão 4 — lacunas fechadas (2026-10-11)**, escolha do usuário via `AskUserQuestion`:
    **estáticas B03** (precaução padrão: injeção sem respingos), **B04** (com respingos: EPIs
    completos + descarte) e **B05** (5 momentos); **RPG R9** (5 momentos), **R10** (precaução
    padrão com agulha; o colega sugere reencapar), **R11** (higiene das mãos: técnica e
    execução, 2 situações), **R12** (luvas de procedimento: calçar e retirar, 8 cenas) e **R13**
    (luva cirúrgica, 5 cenas). Total previsto no site: **33 estáticas + 13 RPG guiado**.
    - Passos-âncora de origem D (ex.: "Realizar o procedimento") dão posição ao descarte e aos
      momentos; a ordem dos momentos 3 e 4 do B05 é fixada pela história do caso (o roteiro
      numera os momentos mas não define a ordem em que ocorrem).
    - `gerar-json.mjs` agora também grava `estaticas-novas.json` (o que não está em
      `publicadas.json`); `gerar-json-rpg.mjs` grava `rpg-novos.json` (idem, `publicadas-rpg.json`
      = os 8 casos no ar); `gerar-word*.mjs --novas` gera só o que é novo. Pasta de importação:
      `Documents/OSCE-HM1-N1-NOVAS-PARA-IMPORTAR/` (3 estáticas + 5 RPG + LEIA-ME).
    - Testes: `todas.test.ts` (33 estações, 4 a 6 distratores, sem marca crítica) e
      `rpg.test.tsx` (13 casos validados e jogados: tudo certo = 10; errar uma vez por cena = 5);
      `OsceView.test.tsx` joga as 33 estáticas. Nenhum código de produção mudou: não precisa de
      deploy, só importar.
  - ℹ️ **Estado de produção observado em 2026-10-10 (noite):** o banco já tem **as 30 estações
    estáticas** (importadas pelo usuário depois da revisão 3; conferido via REST, slugs iguais
    aos de `todas.json`). `publicadas.json` atualizado com os 30. Os Word v3 foram gerados antes
    disso e ainda dizem "AINDA NÃO PUBLICADA" — regenerar mostra "JÁ NO AR".

  **Fase 3 — opcional:** modo treino (retorno a cada clique) × modo prova; imagem de
  referência no gabarito (só com autorização de uso das figuras); tempo limite por estação.

  **Conteúdo estático planejado (detalhar estação a estação na etapa de conteúdo):**
  - Biossegurança: higiene das mãos com água e sabão (passos 0–11); fricção com preparação
    alcoólica (1a/1b–8, 20–30 s); paramentação sem touca (roteiro p. 8) e com touca (p. 9),
    variando máscara (cirúrgica/PFF2) e luva (procedimento/cirúrgica); desparamentação sem e
    com touca; precaução de contato, gotículas e aerossóis (EPIs do card de cada uma, na ordem
    geral); calçar e retirar luva de procedimento; calçar luva cirúrgica (6 passos).
    Distratores só de itens/erros presentes no roteiro (ex.: propé, máscara errada para o
    caso, reencapar agulha).
  - Sinais Vitais: preparo e desinfecção do material + apresentação/consentimento; pulso
    (30 s × 2 se sem alteração de ritmo/amplitude nos primeiros 30 s; senão 1 min); respiração
    (logo após o pulso, mantendo a palpação, sem avisar o paciente, 1 min); PA método indireto
    (palpatório → auscultatório, com todos os detalhes do roteiro); PA em gestante (decúbito
    lateral esquerdo ou dorsal); sequência completa de SSVV terminando em informar os achados.

  **Conteúdo RPG planejado (depois da Fase 2):** narrar a técnica num ambiente realista —
  entrar/sair de quarto com precaução (paramentação → ação simples → desparamentação); SSVV
  completo com valores revelados pela narrativa; hiato auscultatório (pular o palpatório
  subestima a PAS — Imagem 1 do roteiro); pulso com alteração de ritmo contado em 30 s.

- [x] **6.18 — Peças 3D escaneadas no Laboratório (alfinete ou linha sobre a peça)** — Fase 1
  no ar desde 2026-10-21; confirmada pelo usuário em 2026-10-22 (peça abrindo como aluno, no
  computador e no iPhone — o ajuste de largura no celular entrou no 6.19).

  **Origem:** ideia do usuário — fotografar peças do laboratório de anatomia (só ossos e peças
  de plástico, sem peças úmidas) no iPhone 15 Pro Max e usá-las em 3D, marcando a estrutura
  com **alfinete** (como na prova prática) ou **linha** (suturas cranianas, p. ex.).

  **Decisões (com o usuário, 2026-10-21):**
  - **Entra no Lab, estilo Anki** — mesma fila, "Lembrei fácil", retomar sessão, treino das
    difíceis e liberação N1/N2. O aluno **não digita**: pensa, revela e se autoavalia. Evita
    interpretar escrita com IA (custo + `/api/chat` sem autenticação).
  - **Fase 2 (opcional, depois de usar):** modo 5 alternativas com distratores automáticos
    tirados dos outros alfinetes da mesma peça. Não iniciar sem pedido do usuário.
  - **Captura:** app Reality Composer (Object Capture, captura guiada, grátis) → `.usdz`.
    Validado com um crânio: 25 mil triângulos, textura 2048², resultado aprovado pelo usuário.
  - **Biblioteca 3D:** three.js direto (não `<model-viewer>`), porque a linha precisa ser
    desenhada colada na superfície. Carregado sob demanda (`lazy`) — chunk próprio (~166 KB
    gzip), não pesa no Lab de lâminas nem no resto do app.

  **O que foi feito:**
  - `scripts/usdz-to-glb.py` — converte `.usdz` (arquivo ou pasta inteira) para `.glb`, com
    texturas em JPEG (crânio: 7,8 MB → 1,4 MB). Requer `pip install usd-core numpy pillow`.
    Scans ficam fora do repo (`Documents/scans-anatomia/`).
  - `types.ts` — `LabQuestion.imageUrl` virou opcional; novo `model3d` (`modelUrl`,
    `modelName`, `marker`, `camera`). Marcador: `pin` (`position` + `direction` da haste) ou
    `line` (`points` achatados — Firestore não aceita array dentro de array).
  - `utils/anatomyMarkers.ts` (+ teste) — validação, achatamento de pontos, descarte de pontos
    próximos no traço, arquivos a apagar (deduplicados) e órfãos após edição.
  - `components/anatomy3d/AnatomyViewer.tsx` — cena three.js, ferramentas Girar/Alfinete/Linha,
    ângulo inicial salvo por questão (o ângulo em que o admin marcou).
  - `features/admin/components/AdminLab3DEditor.tsx` — aba "Peças 3D" no Admin → Lab: várias
    peças por Lab, várias questões por peça, editar Lab 3D existente (ids das questões
    preservados → progresso dos alunos não se perde). Nada sobe antes de "Salvar".
  - `labService` — `updateLabSimulation` (regrava o doc e só depois apaga peças órfãs);
    `removeLabSimulation` passou a apagar também os `.glb`.
  - `LabQuizView` — questão com `model3d` mostra a peça no lugar da imagem, com botão
    "Ângulo inicial".
  - Sem mudança em `firestore.rules`: `labSimulations` já é leitura autenticada / escrita admin.

  **Lições do desenvolvimento:**
  - Alfinete saindo reto da superfície aponta para a câmera e a cabeça **tampa o ponto
    marcado** (visto em screenshot). A haste é inclinada para cima/direita da tela de quem
    marcou — por isso o campo é `direction`, não `normal`.
  - Verificado com Playwright numa página de teste temporária (removida): peça carrega,
    alfinete e linha gravam coordenadas válidas, visão do aluno reabre no ângulo salvo.
    **Não** testado: upload real para o Storage e leitura do `.glb` em produção.

  **Implantação (2026-10-21):** mergeado no `main` (`3f4656f`) e no ar. Upload para
  `lab_models/` funcionou de primeira (a regra do Storage já permitia). A peça **não abria na
  tela do aluno**: erro de CORS. Resolvido pelo usuário no Cloud Shell — CORS do bucket
  `monitor-virtual-fms.firebasestorage.app` = `[{"origin":["*"],"method":["GET","HEAD"],
  "maxAgeSeconds":3600}]` (recomendação da documentação do Firebase; a leitura continua
  exigindo o token do link). Confirmado com `curl` no objeto real: `Access-Control-Allow-Origin: *`.

  🔴 **Lição — CORS do Storage não se testa com objeto inexistente.** O primeiro diagnóstico
  checou CORS com `curl` num caminho que não existia e viu `Access-Control-Allow-Origin: *` —
  falso positivo: a resposta **404** vem do front-end do Firebase (que sempre põe o cabeçalho),
  mas o **conteúdo** de um objeto real vem do bucket do Google Cloud, que só manda o cabeçalho
  com CORS configurado. Testar sempre com o link de um arquivo que existe. Também não dá para
  contornar no código: `getBlob`/`getBytes` do SDK exigem o mesmo CORS. `<img>` (lâminas) nunca
  precisou dele, por isso o problema só apareceu com o `.glb` (baixado via `fetch`).

- [x] **6.19 — Abertura do app mais rápida** — no ar em 2026-10-22 (merge `1c48bfe`).

  **Medido em produção depois (Playwright, mediana de 3, tela de login):** 1ª visita 1,6 s em
  rede rápida / 2,5 s em 4G simulado; **2ª visita 0,8 s / 0,9 s** (cache dos assets). A medição
  "antes" foi de execuções avulsas (2,4–4,7 s rápida, ~3,7 s 4G), então a comparação da 1ª
  visita é indicativa; a da 2ª visita é o ganho grande. Conferido também: `Cache-Control`
  immutable nos assets, `index.html` sem cache, asset inexistente → 404, F5 em rota interna e
  `/api/chat` funcionando.

  **Achado no teste do usuário no iPhone (corrigido no mesmo branch, `d98601b`):** a tela da
  peça 3D (6.18) ficava mais larga que o celular (682 px numa tela de 430). O canvas gravava a
  largura em px na 1ª medição e a tela do Lab, dentro do `main` flex-col com `mx-auto`, era
  dimensionada pelo conteúdo. Canvas agora 100% do contêiner (`setSize(w, h, false)`) e as 3
  telas do `LabQuizView` com `w-full`. **Lição:** componente novo de largura fixa dentro do
  `main` precisa de teste em viewport de celular — o desktop não mostra o problema.

  **Prévias da Vercel e login Google:** cada prévia tem domínio aleatório, fora dos "Domínios
  autorizados" do Firebase Auth → o popup do Google abre e fecha. Para testar login numa
  prévia, autorizar o domínio dela (Authentication → Configurações) ou publicar direto.

  **Origem:** usuário achou o app lento na primeira abertura. Medido em produção com Playwright
  (cache vazio, tela de login): conteúdo visível em 2,4–4,7 s em rede rápida e ~3,7 s em 4G
  simulado. Linha do tempo: ~1–1,9 s baixando o JS inicial (253 KB gzip) + ~0,5–1 s esperando o
  Firestore antes da primeira tela. Na mesma investigação, confirmado que o 6.18 **não** pesou
  no pacote inicial (254,1 → 254,7 KB gzip, comparado com o mesmo `.env` nos dois builds — sem
  ele o Sentry some do build antigo e a comparação engana).

  **Feito (opções A + B aprovadas pelo usuário):**
  - `vercel.json`: `/assets/*` com `Cache-Control: public, max-age=31536000, immutable` (antes
    `max-age=0, must-revalidate` — o navegador revalidava cada arquivo a cada visita). Os nomes
    têm hash e mudam a cada deploy, então guardar para sempre é seguro; o `index.html` continua
    sem cache. O rewrite da SPA passou a ignorar `/assets/` → arquivo de deploy antigo dá 404
    de verdade, em vez do HTML com status 200.
  - `index.html`: `preconnect` com `firestore.googleapis.com`.
  - Storage (`storageService`) e Analytics (`firebase.ts`) carregados sob demanda; Sentry
    (`sentry.ts` + `sentryClient.ts`) carregado após a primeira tela. **Custo aceito:**
    `console.error` e erros globais dos primeiros segundos não chegam ao Sentry; erro de
    renderização continua chegando (`reportReactError` força o carregamento).
  - **Pegadinha:** `import('@sentry/react')` sob demanda traz o pacote inteiro (replay,
    feedback: 494 KB / 163 KB gzip). A ponte `sentryClient.ts`, que reexporta só as 3 funções
    usadas, devolve o tree-shaking (90 KB / 30 KB gzip).
  - **Resultado:** pacote inicial 254,7 → 210,6 KB gzip (−17%). Visitante deslogado testado no
    build de produção local: tela de login renderiza, nenhum erro.

  **Fica para depois (opção C, risco médio):** cache local do Firestore (`persistentLocalCache`)
  para a tela abrir com os dados da última visita. Mexe em `useAppConfig` — o lugar do
  incidente do `isLoading` — então exige teste dedicado como visitante deslogado.

- [x] **6.20 — Aluno troca de período sozinho, sem aprovação** — no ar em 2026-10-22 (merge `bd0a7e3`, regras publicadas antes); implementado em 2026-10-22
  (branch `feat/aluno-troca-periodo`). **Depende de publicar o `firestore.rules` antes do
  código** (sem a regra nova, a troca falha com mensagem de erro e o aluno fica onde estava).

  **Pedido do usuário:** o aluno muda de período quando precisar, sem a coordenação aprovar.

  **Diagnóstico:** a aprovação nunca foi trava de segurança — `users/{uid}` já permitia ao dono
  gravar o próprio `periodId`. Era só fluxo de tela (pedido em `periodRequests` → Admin aprova).
  O progresso do aluno (flashcards, tentativas, resultados) é por simulado/disciplina, não por
  período: trocar e voltar não perde nada. `extraPeriodIds` (monitores) não mudou.

  **Decisões do usuário:** manter histórico das trocas no Admin; a aba "Solicitações" vira
  "Trocas de Período" (histórico), e pedidos antigos pendentes ainda podem ser aprovados.

  **Feito:**
  - `authService.changeOwnPeriod` — `writeBatch` grava o `periodId` e o registro
    (`status: 'self'`) juntos: não existe troca fora do histórico. `submitPeriodChangeRequest`
    removido.
  - `firestore.rules` — `periodRequests` aceita `status in ['pending', 'self']` na criação
    (`pending` só para abas abertas com o código antigo); continua exigindo `userId ==
    request.auth.uid`. +6 casos em `scripts/test-firestore-rules.mjs` (troca própria em batch,
    não registra em nome de outro, não cria "aprovado", aluno não lê o histórico, admin lê,
    aluno B não troca o período do A) — todos passando.
  - `Header` — modal "Mudar de Período": escolhe, botão "Ir para o Xº período", vai direto para
    `/periodo/{novo}`; erro aparece no modal (antes era só `console.error`).
  - `AdminView` — aba "Trocas de Período", selo "Feita pelo aluno" para `status: 'self'`.


- [~] **6.21 — Editor 3D: reta e marca-texto** — no ar em 2026-10-22 (merge `2e4ee8f`),
  aguardando teste do usuário em produção.

  **Pedido do usuário:** além do alfinete e da linha à mão livre, poder traçar **linha reta** e
  usar um **marca-texto** que pinta a peça de forma translúcida, com espessura regulável.

  **Como ficou:**
  - **Reta** — dois cliques (A e B). O segmento é amostrado e cada amostra é projetada na
    superfície pela linha de visão da câmera: reta na tela de quem marcou, colada no osso.
    Gravada como `type: 'line'` comum → a tela do aluno não mudou.
  - **Marca-texto** — novo marcador `{ type: 'paint', strokes: [{ radius, points, normals }] }`.
    Renderizado como cópia da malha com cor RGBA por vértice (`polygonOffset`, sem escrever
    profundidade). Tinta cheia até 60% do raio e esmaecendo até a borda; traços sobrepostos
    usam o MAIOR valor (não escurecem); vértice com normal oposta à do pincel não recebe tinta
    (não atravessa osso fino). Espessura 1–10 proporcional à diagonal da peça (≈ mm mostrado
    no editor, assumindo metros do Object Capture). "Desfazer traço" remove o último.
  - Lógica pura (`accumulatePaintPoint`, `computePaintAlpha`, `paintRadiusFor`,
    `estimateDocBytes`) em `utils/anatomyMarkers.ts` com testes (+6). `paintRadiusFor` fica no
    util, não no visualizador: importar do visualizador puxaria o three.js para o chunk do Admin.
  - Antes de subir as peças, o editor estima o tamanho das marcações e recusa salvar acima de
    ~900 KB (limite de 1 MB por documento — o Lab inteiro é um documento), sugerindo espessura
    maior ou dividir o Lab.
  - Verificado com Playwright no próprio editor (página de teste temporária, removida):
    pintura em 2 traços, desfazer, gravar questão, reta em 2 cliques — sem erros de console.


- [x] **6.22 — Várias marcas por questão + reta que aceita arrasto** — no ar em 2026-10-22
  (merge `803647f`).

  **Pedido do usuário:** mais de um alfinete e mais de uma linha (livre ou reta) na mesma
  questão — estruturas pares e estruturas em mais de um lugar. E: "a linha reta não está
  funcionando".

  **Diagnóstico da reta:** no 6.21 ela funcionava só com dois cliques separados, e no modo Reta
  o arrasto girava a peça. Quem tenta traçar a reta arrastando de A até B (o gesto natural) via
  a peça girar e nenhuma linha. Agora aceita os dois gestos (arrastar A→B com prévia, ou clicar
  A e depois B); no modo Reta o arrasto desenha, como Linha livre e Marca-texto.

  **Como ficou:**
  - `LabModel3D.markers: AnatomyMarker[]`; `marker` (único) continua lido para as questões
    salvas antes — sempre via `questionMarkers()`, que devolve a mesma lista quando já está no
    formato novo (o visualizador refaz a cena quando a identidade muda; a tela do aluno ainda
    usa `useMemo` para o formato antigo). Ao salvar, o editor grava só `markers`.
  - Editor: cada marca SOMA às anteriores; marca-texto é uma área por questão (traço novo
    substitui a pintura anterior com todos os traços, indo para o fim da lista). "Desfazer"
    tira a última marca (no marca-texto, o último traço); "Limpar" apaga todas. Contador de
    marcas embaixo da peça e no formulário; lista mostra "×N". Câmera da questão = ângulo da
    última marca desenhada.
  - Lógica pura em `utils/anatomyMarkers.ts` (`questionMarkers`, `addMarkerToList`,
    `undoLastMarker`, `paintStrokesOf`) com testes (+5).
  - Verificado com Playwright no editor (página temporária, removida): 2 alfinetes, reta por
    arrasto, reta por 2 cliques, pintura + desfazer, questão salva reabre com as 4 marcas.


- [x] **6.23 — Editor 3D no computador: zoom, espessura da linha, atalhos** — no ar em
  2026-10-22 (merge `fc1cfb8`).

  **Pedido do usuário:** ele cadastra e edita as peças pelo computador — melhorar o uso com
  mouse e touchpad, barra de zoom à direita da peça e espessura regulável nas linhas (livre e
  reta).

  **Como ficou:**
  - **Barra de zoom** vertical à direita (+ / −), em escala logarítmica entre min/maxDistance;
    acompanha a roda do mouse / pinça do touchpad. Também aparece para o aluno, só em `md+`.
  - **Espessura da linha**: `line.radius` opcional; ausente = padrão antigo (0,35% da diagonal,
    tamanho 3 da escala 1–10). Régua "Espessura da linha" nas ferramentas Linha livre e Reta.
  - **Espaço (ou Alt) + arrastar** gira a peça em qualquer ferramenta; **atalhos** G/A/L/R/M e
    Ctrl+Z; cursor mira/mão conforme a ferramenta.

  **Achados no teste (Playwright no editor, página temporária removida):**
  - Depois da 1ª marca, o campo **Resposta** puxava o foco (`autoFocus`): o Espaço virava
    espaço digitado e os atalhos viravam letras. Removido o `autoFocus` — quem marca várias
    estruturas antes de escrever a resposta precisa do teclado livre.
  - "Está digitando?" agora só considera campos de texto (`utils/keyboard.ts` + teste): régua
    de espessura com foco não pode bloquear os atalhos.
  - "Mouse sobre a peça" vem da última posição do ponteiro, não de pointerenter/leave — a
    captura do ponteiro durante um traço desarranjava esses eventos.
  - Espaço liga o giro na hora (não no próximo quadro): apertar e arrastar no mesmo instante
    deixava sem desenhar e sem girar.


- [~] **6.24 — Banco de Peças 3D** — no ar em 2026-10-22 (merge `8bfead2`, regras publicadas
  pelo usuário antes), aguardando o teste dele no Firebase real.

  **Pedido do usuário:** em vez de subir a mesma peça em cada disciplina (arquivo duplicado),
  ter um banco de peças e importar em cada Lab.

  **Avaliação dada ao usuário:** economia de espaço é pequena (~1,4 MB por peça convertida); o
  ganho real é manutenção, organização, montar Lab sem upload e exclusão segura. E o momento
  era bom: só existia o crânio cadastrado.

  **Decisão: sem "trocar arquivo" (re-scan).** Um escaneamento novo da mesma peça física sai em
  outro sistema de coordenadas (o Object Capture não sabe que é o "mesmo" crânio): todas as
  marcas dos Labs ficariam fora do lugar. Peça escaneada de novo entra como peça nova.

  **Como ficou:**
  - Coleção `anatomyModels/{id}` `{ name, url, sizeBytes, createdAt }`, só admin lê/grava
    (+5 casos em `test-firestore-rules.mjs`). Ligação com as questões = `model3d.modelUrl`
    (cada upload tem URL única) — nenhuma mudança no que o aluno lê.
  - `services/anatomyModelsService.ts`: subir (`lab_models/banco/…`), registrar peça antiga,
    renomear (batch: banco + `modelName` em todos os Labs que usam), apagar (recusa se em uso).
  - `utils/anatomyModels.ts` (+ teste): uso por Lab, peças fora do banco, renomear questões.
  - **Mudança de dono:** apagar/editar um Lab não apaga mais peça 3D (`collectStorageUrls` só
    devolve imagens de lâmina) — a peça pertence ao banco.
  - Admin → Lab ganhou o modo **Banco de Peças 3D** (subir, ver em 3D, renomear, apagar só se
    fora de uso, em quais Labs está). O editor do Lab 3D troca o upload por **"Adicionar peça
    do banco"** (busca + subir peça nova ali mesmo); salvar o Lab não sobe arquivo nenhum. O
    nome que o aluno vê vem do banco.
  - Peças subidas antes do banco entram sozinhas ao abrir a aba Lab do Admin
    (`unregisteredModels` + `registerExistingAnatomyModel`, tamanho via `HEAD`).
  - Sem a regra publicada, o Admin mostra aviso vermelho em vez de "carregando" eterno.
  - Verificado com Playwright (página temporária com dados de exemplo, removida): lista, uso,
    apagar bloqueado quando em uso, prévia 3D, seletor com busca e "Já neste Lab". **Não**
    testado contra o Firebase real: upload, renomear com propagação, apagar e o registro
    automático do crânio — ficam para o teste do usuário depois de publicar as regras.


- [~] **6.25 — Tipo da dica do Lab vira o título do card** — no ar em 2026-11-26 (PR #17,
  merge `289f53d`), aguardando o usuário conferir na tela com os simulados de Morfo da UC IX.

  **Pedido do usuário:** os três cards "Dica Estratégica 1/2/3" deveriam dizer que tipo de
  dica é (Localização, Função, Origem, Inserção...), conforme a imagem e a pergunta.

  **Decisões (escolhidas pelo usuário):** o tipo **substitui** o título "Dica Estratégica N"
  (não é subtítulo); no CSV ele vai **na própria célula**, antes de uma barra vertical:
  `Localização | Fossa craniana anterior`.

  **Como ficou:**
  - Nenhum campo novo: o tipo fica dentro do texto da dica (`aiIdentification`, `aiLocation`,
    `aiFunctions`) e é separado só na exibição. Assim o importador CSV e o editor 3D funcionam
    sem mudança, e Firestore/regras ficam intactos. O separador do CSV é `;`, então a `|` passa.
  - `utils/labHints.ts` (+ teste): `parseLabHint` — só a 1ª barra separa; rótulo vazio ou com
    mais de 40 caracteres é tratado como texto comum (barra no meio de uma frase).
  - `LabQuizView`: cards gerados de uma lista (cor e ícone por posição, como antes); sem
    rótulo, volta "Dica Estratégica N" — Labs antigos não mudam.
  - Instruções no Admin → Lab (importação CSV) e exemplos nos campos de dica do editor 3D.

  **Achado:** `npm run test` falhava nos 31 arquivos com `Cannot read properties of undefined
  (reading 'config')` — não era código nem dependência (`npm ci` não resolveu). O VS Code abre o
  projeto como `c:\` minúsculo e o Vitest carrega a si mesmo duas vezes. Rodando a partir de
  `C:\Users\...` (C maiúsculo), os 408 testes passam.

  **Primeiro uso:** 3 simulados de Morfo da UC IX (19 + 12 + 11 questões) gerados a partir dos
  slides, roteiros preenchidos e transcrições das aulas — imagens dos slides, com os rótulos que
  entregavam a resposta recortados, e todas as dicas no formato `Tipo | texto`.

- [ ] **6.26 — Plano VIP: roteiros de anatomia do aluno, banco de imagens e IA** —
  *planejado em 2026-12-01, nada executado.*

  **Pedido do usuário:** dois tipos de usuário. **Comum:** simulados estáticos e teóricos +
  compartilhamento de arquivos (materiais). **VIP:** tudo que usa IA + montar o próprio roteiro
  2D de anatomia, estudar e transformar em simulado (flashcard), compartilhar.

  **Decisões fechadas:**
  - **Quem é VIP:** documento `vip/{uid}` com `validoAte`, gravável **só pelo admin** (Custom
    Claim `admin`); o aluno só lê o próprio. Validade vence sozinha → encaixa no pagamento por
    tempo determinado que virá depois. Não fere a D5 (o aluno não grava esse documento). Por
    ora o admin escolhe da lista de usuários numa aba "VIP" do Admin.
  - **IA só para VIP:** hoje são o **OSCE RPG com IA** (`DynamicOsceView`) e o **Paciente
    Virtual/Anamnese** (`OsceAIView`), que rodam sem login desde o 6.16. Passam a exigir VIP;
    `/api/chat` passa a verificar login + VIP (`api/_lib/firebaseAuth.ts` já verifica o token)
    — fecha a brecha registrada no CLAUDE.md. Estático e RPG Guiado continuam no comum.
  - **Área "Teste":** **um caso de cada modo com IA** liberado para quem não é VIP
    experimentar, com **limite global de 10 usos por dia** (todos os usuários somados), contado
    no servidor.
  - **Compartilhamento de roteiros:** só VIP, para a **mesma turma** (= período). Troca de
    período limitada pelo item 6.27.
  - **Storage:** basta ser VIP para ler as imagens.
  - **Cota por VIP:** 200 MB de imagens e um teto mensal de gerações com IA.

  **Funcionalidade:**
  - Roteiro: escolher um **modelo pronto** (publicado pelo admin, só texto), **importar de PDF**
    (texto extraído no navegador com pdf.js; 1 chamada de IA, só texto, devolve itens + sugestão
    de divisão; PDF escaneado → modo manual) ou **criar do zero**.
  - Divisão em seções (ex.: Pelve, Coxa, Perna e pé) sugerida; o aluno aprova, edita ou não divide.
  - Cada item: uma ou mais imagens — **upload, câmera do celular** ou **banco** — com marcações
    vetoriais (seta, reta, curva, tracejado, círculo, área esmaecida) em JSON, coordenadas 0–1.
    A imagem nunca é "queimada"; a mesma imagem em vários itens vira **camadas** liga/desliga no
    modo estudo; no flashcard aparece só a camada da pergunta.
  - **Banco público por roteiro:** o aluno marca "Compartilhar no banco" (desligado por padrão);
    a imagem fica catalogada pelo item do roteiro e é reaproveitada sem duplicar o arquivo;
    admin pode remover qualquer imagem.
  - Pergunta + 3 dicas: manual ou por IA, com **direcionamento por tipo** (origem, inserção,
    ação, inervação...) no roteiro/seção, ajustável por item, rótulo no formato do 6.25. IA em
    **1 chamada por seção**, só itens vazios, com **cache compartilhado** por
    (resposta + tipos de dica).
  - Estudo: modo roteiro (camadas) e **flashcard** no player do Lab (desenha a camada vetorial).

  **Economia de espaço:** compressão no navegador (WebP ~1600 px, ~300 KB); hash do arquivo
  evita duplicata; seções em subcoleção (`roteiros/{id}/secoes/{secaoId}`) para não chegar no
  1 MB por documento; imagem só é apagada quando nenhum roteiro a usa.

  **Fases (cada uma vai ao ar sozinha):** (1) VIP + aba no Admin + IA do OSCE só VIP + área
  Teste + `/api/chat` protegido + regras com teste; (2) roteiro manual, seções, upload/câmera,
  "Meu banco", editor 2D; (3) estudo com camadas + flashcard; (4) compartilhar com a turma,
  duplicar, banco público, modelos do admin; (5) importar PDF + divisão (IA); (6) pergunta e
  dicas por IA, direcionamento, cache e cota.

  **Fase 1 detalhada (aprovada em 2026-12-05, junto com o 6.27):**
  - `vip/{uid}` (`validoAte`, `concedidoPor`, `concedidoEm`): admin lê/grava, aluno só lê o
    próprio. `utils/vip.ts` (`isVipActive`, com teste) + `services/vipService.ts`.
  - Admin → **Usuários** (`AdminUserAccess`, sem aba nova): selo "VIP até …", Conceder (30 dias /
    6 meses / até uma data), Revogar, filtro "só VIPs".
  - **RPG com IA** e **Paciente Virtual**: só VIP. Aluno logado não VIP e **visitante sem login**
    veem "Exclusivo VIP" + link para o caso de Teste do modo. Estático e RPG Guiado sem mudança.
  - **Área Teste:** admin marca 1 estação por modo com IA como `trial` (Admin → OSCE). **Um uso =
    um caso iniciado.** Ao iniciar, grava `trialSessions/{idAleatório}` + soma 1 em
    `trialUsage/{AAAA-MM-DD}`; a regra aceita **sem login**, só +1 e no máximo 10 por dia. Risco
    aceito: alguém pode esgotar os 10 do dia de propósito; o custo continua limitado.
    **Não** usar login anônimo do Firebase: as regras com `isSignedIn()` liberariam leitura de
    questões/Labs para visitantes anônimos.
  - `/api/chat`: `aiService.ts` envia o ID token (ou o id da sessão de Teste). O servidor só chama
    o Gemini para **VIP ativo** (lê `vip/{uid}` via REST com o próprio token do aluno — sem
    credencial de serviço no Vercel) ou **sessão de Teste válida** (existe, estação `trial`,
    menos de 1 h). Senão, 401/403 com mensagem em português. Limite por IP continua.
  - Testes: regras no emulador (aluno não se concede VIP; VIP vencido não passa; contador não
    passa de 10 nem volta; troca de período limitada) + teste do servidor (sem token 401, comum
    sem sessão 403, VIP passa) + `typecheck`/`lint`/`test`/`test:rules`/`build` + teste manual
    **como visitante deslogado** (Estático e Guiado continuam abrindo).
  - Publicação: o usuário publica as regras no console **antes** do merge do código.

  🛠️ **Fase 1 implementada em 2026-12-05** (branch `feat/vip-fase1`, **não publicada**; junto
  com o 6.27):
  - Regras (`firestore.rules`): `users/{uid}` deixou de ser "dono grava tudo" — o aluno não grava
    `extraPeriodIds` (achado: antes ele mesmo se dava acesso a outros períodos, furando qualquer
    limite), não apaga o próprio perfil e só troca de período subindo `periodChanges` de 1 em 1
    (máx. 2 no semestre de `request.time`, UTC); `vip/{uid}`; `config/aiTrial` (público);
    `trialSlots`/`trialSessions` (vagas `{dia}_{1..10}` com dia de Brasília, criadas em batch e
    apontando uma para a outra; `createdAt` = hora do servidor). O campo do VIP chama
    **`validUntil`** (não `validoAte`, convenção de nomes em inglês).
  - Regra pura com teste: `utils/academicTerm.ts`, `utils/vip.ts`, `utils/aiTrial.ts`.
  - Serviços: `vipService.ts`, `aiTrialService.ts`; `authService.changeOwnPeriod` grava o contador
    e `setUserPeriodChanges` (admin) devolve uma troca.
  - Servidor: `api/_lib/aiAccess.ts` (+ teste) decide admin/VIP/sessão de Teste; `/api/chat`
    responde 401/403 com mensagem em português (`code: 'ai-access'`) antes de chamar o Gemini.
    `verifyFirebaseIdToken` passou a devolver `admin: true` quando há o claim. Leitura de
    `vip/{uid}` e das sessões por REST do Firestore, sem credencial de serviço.
  - Cliente: `aiService.ts` manda `Authorization` (ID token) e `X-Trial-Session`; 401/403 não é
    retentado e vira mensagem "🔒 …" no chat. `AuthContext` expõe `isVip`/`vipUntil`.
    `features/osce/AiAccessGate.tsx` (+ teste) envolve RPG com IA e Paciente Virtual em
    `OsceExecFlow`: VIP/admin entram; caso de Teste mostra o saldo do dia e ocupa a vaga;
    demais veem "Exclusivo VIP" com link para o caso de Teste. Selos "👑 VIP" / "🧪 Teste
    grátis" na lista do OSCE.
  - Admin: aba **Usuários** ganhou a lista de VIPs (clique abre o usuário), conceder 30 dias /
    6 meses / até uma data, revogar e "Liberar mais uma troca" de período. Aba **OSCE** ganhou
    "Casos de Teste da IA" (um por modo, com o saldo do dia).
  - Header: "Você ainda pode trocar de período X vez(es) neste semestre"; com 0, seletor travado
    e "Limite de trocas atingido neste semestre. Fale com o administrador."
  - Verificado: `typecheck` ✅, `lint` 22 (nenhum novo) ✅, `vitest` 443 ✅, `test:rules` ✅ (47
    novos), `build` ✅; navegador como **visitante deslogado** contra o build local: login,
    `/simulators`, estação estática e RPG Guiado abrem, sem erro de JS.
  - ⚠️ **Achado: o banco de produção não tem nenhuma estação `rpg` nem `ai`** (33 estáticas +
    21 guiadas, conferido via REST em 2026-12-05). Hoje nenhum simulado com IA está visível; a
    trava fica pronta para quando forem cadastrados, e a área Teste só funciona depois que
    existir ao menos uma estação de cada modo.
  - 🚀 **No ar em 2026-12-05** (merge `52b77c7`; regras publicadas pelo usuário). Conferido em
    produção: `/api/chat` sem login responde 401 "exclusivo para usuários VIP"; `config/aiTrial`
    legível sem login (regra nova ativa); como visitante deslogado, login, `/simulators`,
    estação estática e RPG Guiado abrem sem erro de JS.
  - **Falta (usuário):** testar as telas novas do Admin (VIPs e troca extra em Usuários; casos de
    Teste em OSCE) e a troca de período como aluno; cadastrar estações `rpg`/`ai` para a área
    Teste ter o que oferecer.

  🛠️ **Fase 2 implementada em 2026-12-05** (branch `feat/vip-fase2-roteiros`, **não publicada**):
  - Telas `/roteiros` ("Meus roteiros" + "Meu banco de fotos") e `/roteiros/:roteiroId`
    (seções, itens com resposta/pergunta/3 dicas com tipo, fotos e marcações), com
    `ProtectedRoute` + `VipOnly`; botão "🦴 MEUS ROTEIROS" no Header só para VIP/admin.
    Salvamento automático por seção (~1 s), gravação imediata ao sair da tela e aviso ao
    fechar a aba com algo pendente; alerta se a seção passar de 900 KB.
  - Editor de marcações (`features/roteiros/MarkEditor.tsx`, + teste): seta, reta, curva
    (nasce reta, dobra pela alça amarela), círculo, pintura translúcida, tracejado, cores,
    espessura, selecionar/ajustar pontos, desfazer (Ctrl+Z), apagar (Delete). Marcas em
    `utils/roteiro.ts` (+ teste): coordenadas 0–1 em lista plana, 4 casas.
    `components/roteiro/MarkLayer.tsx` desenha em SVG (contorno branco) — reaproveitado na
    Fase 3. Verificado no navegador (página de teste temporária, removida), computador e
    celular: as 5 ferramentas desenham e salvam, sem rolagem horizontal. **Achado e
    corrigido na captura:** alças de ajuste proporcionais à foto sumiam no celular (≈4 px) —
    agora têm tamanho fixo de tela.
  - Fotos: compressão no navegador (`utils/imageCompression.ts`: WebP ≤1600 px, ~350 KB,
    rotação do EXIF), botões "Tirar foto" (`capture="environment"`) e "Enviar do aparelho";
    mesma foto (SHA-256) não duplica; leitura por `getBlob` (respeita a regra), não por link.
    Apagar foto do banco é bloqueado se algum item ainda a usa.
  - Dados: `roteiros/{id}` + `roteiros/{id}/secoes/{id}` + `roteiroImagens/{id}`; Storage em
    `roteiros/{uid}/`. Regras: só VIP ativo/admin cria/edita; dono lê/apaga o seu mesmo com
    VIP vencido; lista sem filtro por dono é recusada.
  - **`storage.rules` entra no repositório pela primeira vez** (antes só no console), com
    `npm run test:storage-rules` (Firestore + Storage no emulador, 21 testes, incluindo os
    caminhos antigos `lab_images/`, `lab_models/`, `materials/`).
  - Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 463 ✅, `test:rules` ✅ (+21),
    `test:storage-rules` ✅, `build` ✅.
  - **Falta (usuário):** comparar `storage.rules` com as regras atuais do console do Storage
    (publicar substitui tudo) → publicar Storage e Firestore → merge. Testar com conta VIP no
    celular (câmera real) e no computador.

  🛠️ **Fase 3 implementada em 2026-12-05** (branch `feat/vip-fase3-estudo`, em cima da Fase 2,
  **não publicada**):
  - `/roteiros/:roteiroId/estudar` com dois modos, abertos pelos botões "Estudar por camadas" e
    "Flashcards" do editor (que gravam o que estiver pendente antes de abrir).
  - **Camadas:** por seção; cada foto mostra as marcações de todos os itens que a usam, uma cor
    por item, com liga/desliga, "só esta", ligar/desligar todas e "esconder nomes" (autoteste).
  - **Flashcards:** a seção (ou o roteiro inteiro) vira um `LabSimulation` em memória
    (`utils/roteiroStudy.ts`, + teste) e roda no player do Lab — mesma repetição espaçada,
    progresso em `users/{uid}/flashcardProgress/roteiro_{id}_{seção|todas}` (regra já existente).
    Cada foto de cada item é um card; nome da foto neutro ("Foto N"); item sem foto fica de fora.
    `LabQuestion.roteiroImage` só existe em memória (nunca gravado em `labSimulations`).
  - `components/roteiro/PhotoWithMarks.tsx`: encaixa a foto na caixa **sem distorcer**
    (unidades de container `cqw/cqh`). **Achado e corrigido antes de publicar:** a primeira
    versão (e as miniaturas da Fase 2, em 4:3 fixo) esticava foto em pé e tirava as marcas do
    lugar. Conferido no navegador: foto deitada e em pé, caixa larga e miniatura, computador e
    celular — proporção exata e seta acertando o ponto.
  - Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 470 ✅, `build` ✅. Sem regra nova.

  🛠️ **Fase 4 implementada em 2026-12-06** (branch `feat/vip-fase4-compartilhar`, em cima da
  Fase 3, **não publicada**; regras novas):
  - **Turma:** botão "Compartilhar com a turma" no editor grava `sharedPeriodId` = período do
    dono (a regra só aceita o próprio período ou desligar; dono que trocou de período continua
    editando e vê aviso). VIP ativo do mesmo período lê roteiro e seções (regra
    `sharedWithMyClass`, que lê `users/{uid}.periodId`); aluno comum, VIP vencido e outro
    período não. Aba **"Da minha turma"** em `/roteiros`; o colega abre direto o estudo
    (o editor redireciona quem não é dono) e tem **"Duplicar para mim"**.
  - **Fotos sem duplicar arquivo:** registro de referência em `roteiroImagens`
    (`sourceImageId` + `fileOwnerId`; a regra exige que o caminho seja o mesmo de um registro
    existente). VIP lê registro de foto por id (mesmo critério do Storage). Apagar foto do
    banco: o arquivo só é apagado se nenhum outro aluno o usa (consulta por `fileOwnerId`);
    senão fica, com aviso.
  - **Banco público** (`roteiroBanco/{imageId}_{itemId}`): ícone 🌐 na foto do item compartilha
    a foto **sem marcações**, catalogada por estrutura/roteiro/seção; só foto tirada pelo
    próprio aluno; tirar a foto do item ou apagar o item tira do banco. Aba "Banco público"
    (busca sem acento, agrupado por roteiro; dono ou admin removem) e "Adicionar foto → Banco
    público" no item (vira referência no banco do aluno). Lista limitada às 300 mais novas.
    ⚠️ Renomear o item depois não atualiza o nome no banco (tirar e compartilhar de novo).
  - **Modelos do admin** (`roteiroModelos/{id}`, só texto): admin publica pelo botão "Publicar
    como modelo" no editor do próprio roteiro; o VIP vê "Ou comece de um modelo pronto" ao
    criar roteiro.
  - Regra pura com teste: `utils/roteiroCopy.ts`. Serviços: `roteiroBankService.ts`,
    `roteiroModelsService.ts`; `roteirosService` (`listSharedWithPeriod`, `duplicateRoteiro`,
    `createRoteiroFromModel`), `roteiroImagesService` (`getImagesByIds`, `ensureInMyBank`).
  - Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 478 ✅, `test:rules` ✅ (+29; um teste
    antigo ajustado: VIP agora lê registro de foto alheio por id, aluno comum não),
    `test:storage-rules` ✅ (sem mudança no Storage), `build` ✅. **Não testado no navegador**
    (precisa de duas contas VIP do mesmo período) — fica para o teste manual.

  🚀 **Fases 2, 3 e 4 no ar em 2026-12-06** (merge `f314d0e`; `firestore.rules` das três fases
  publicado pelo usuário; `storage.rules` já estava). Conferido em produção como visitante
  deslogado: login, `/simulators`, estação estática e RPG Guiado abrem, sem erro de JS;
  `roteiroModelos`/`roteiroBanco` sem login → 403. Telas de roteiro com VIP: teste manual.

  🛠️ **Fase 5 implementada em 2026-12-06** (branch `feat/vip-fase5-importar`, **não
  publicada**; **sem regra nova**):
  - "Novo roteiro → Importar de PDF ou texto" (`features/roteiros/ImportRoteiroPanel.tsx`): o PDF
    é lido **no navegador** (`pdfjs-dist` 6.4.299, carregado sob demanda em chunk separado;
    `utils/pdfText.ts`) — o arquivo nunca sobe. PDF sem texto (escaneado) é detectado e o aluno
    é orientado a colar/digitar a lista.
  - **Organizar com IA:** `POST /api/roteiro-import` (novo), **só VIP/admin** — a sessão da área
    Teste não vale aqui. 1 chamada, só texto (≤ 30 mil caracteres), `gemini-3.6-flash` em modo
    JSON, prompt que proíbe inventar estruturas (`api/_lib/roteiroImportPrompt.ts`). O cliente
    valida a resposta (`utils/roteiroImport.ts`, `sanitizeOutline`: limites, repetidos, seção
    vazia).
  - **Organizar sem IA** (zero token): uma estrutura por linha; títulos de seção por `##`,
    "Pelve:" ou MAIÚSCULAS; marcadores (1., -, •, a)) removidos; frase com mais de 8 palavras
    descartada. Bom para lista colada; num PDF inteiro traz ruído (objetivos, observações) — por
    isso a IA.
  - **Revisão antes de criar:** renomear roteiro/seções, tirar seção ou estrutura, acrescentar
    estrutura, "Não dividir em seções" ↔ "Usar a divisão sugerida". Cria roteiro + seções em um
    batch; fotos, perguntas e dicas o aluno completa depois.
  - Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 490 ✅, `build` ✅. Leitura de PDF
    conferida no navegador com 3 roteiros reais da UC IX (4 e 5 páginas lidas; o PDF escaneado
    de 11 páginas detectado como sem texto). **A chamada real à IA não foi testada** (o
    endpoint só existe depois do deploy e exige login VIP) — teste manual do usuário.
  - ⚠️ Ainda sem teto mensal de IA por VIP (Fase 6); hoje só o limite por IP.

  🚀 **Fase 5 no ar em 2026-12-06** (merge `6253e7c`). Conferido: `/api/roteiro-import` sem login
  → 401 (também com cabeçalho de sessão de Teste); visitante deslogado sem erro de JS.

  🛠️ **Fase 6 implementada em 2026-12-06** (branch `feat/vip-fase6-dicas`, **não publicada**;
  **regras novas** — publicar `firestore.rules` antes do merge):
  - **Dicas por IA:** botão "Gerar dicas com IA (N)" na seção do editor. Só itens com nome e
    **sem nenhuma dica** (nada do aluno é sobrescrito; pergunta só se vazia), até 40 por chamada,
    nos **tipos de cada item** (direcionamento: Origem, Inserção, Ação...). A IA pode trocar um
    tipo que não se aplica (ex.: "Origem" de acidente ósseo). Prompt proíbe a dica entregar o
    nome e pede texto curto e correto (`api/_lib/roteiroAi.ts`). `POST /api/roteiro-hints`.
  - **Cache compartilhado** `roteiroDicasCache/{sha256(estrutura+tipos)}` (sem acento/caixa):
    quem pede o que já foi gerado não gasta IA. Só cria (nunca reescreve), `createdBy`
    registrado, admin apaga. ⚠️ Risco aceito: um VIP poderia gravar entrada ruim direto pela
    regra; o aluno revisa as dicas e o admin apaga.
  - **Teto mensal:** `aiUsage/{uid}_{AAAA-MM}` (mês UTC), **100 usos/mês por VIP** (1 uso = 1
    chamada que vai à IA: importar ou gerar dicas; cache não conta; admin isento). O servidor
    soma +1 com o token do próprio aluno **antes** de chamar a IA; a regra só aceita +1 até 100
    e não deixa apagar (só admin zera). Testado de ponta a ponta no emulador via REST
    (`npm run test:roteiro-ai`, script novo). Editor mostra "IA este mês: X de 100".
  - **Cota de fotos:** 200 MB por VIP, conferida **no aparelho** antes de enviar (barra de uso no
    banco; referência não ocupa; admin sem cota). ⚠️ Não é garantida no servidor (o Storage não
    soma tamanhos) — o limite de 1,5 MB por arquivo continua na regra.
  - Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 500 ✅, `test:rules` ✅ (+12),
    `test:roteiro-ai` ✅ (5), `build` ✅. **Chamada real ao Gemini não testada** (precisa de
    deploy + login VIP).
  - Complementos (mesma branch, 2026-12-06): Admin → Usuários mostra "IA dos roteiros neste mês:
    X de 100" e **"Zerar uso do mês"** (apaga `aiUsage/{uid}_{mês}`; a regra já permitia só ao
    admin). Renomear um item atualiza o nome das fotos dele no banco público (apaga e recria a
    entrada ao sair do campo, só se o nome mudou).

  🚀 **Fase 6 no ar em 2026-12-06** (merge `cdb5cc2`; regras publicadas pelo usuário antes).
  Conferido: `/api/roteiro-hints`, `/api/roteiro-import` e `/api/chat` sem login → 401;
  visitante deslogado sem erro de JS. **Todas as 6 fases do 6.26 no ar** — falta só o teste
  manual com contas VIP (abaixo).

  🐞 **Incidente 2026-12-06 (achado pelo usuário no primeiro uso real):** marcação sem tracejado
  saía com `dashed: undefined` e o Firestore recusava a seção inteira ("Unsupported field value:
  undefined") — nada salvava. Escapou porque o teste de navegador da Fase 2 usou página de teste
  sem gravar no Firestore. Corrigido (`c394691`): o editor não gera mais a chave e
  `withoutUndefined` limpa roteiro/seção antes de gravar; teste de regressão no
  `MarkEditor.test.tsx`. Junto: regra da turma passa a aceitar admin sem VIP (precisa publicar
  `firestore.rules` de novo).

  🛠️ **Período e UC do roteiro (pedido do usuário, 2026-12-06; branch `feat/roteiro-periodo-uc`,
  não publicada):** dois campos opcionais (`periodId`, `disciplineId`) ao criar (já vem o período
  do aluno), ao importar e no editor ("Período e UC"). Modelo herda (roteiro criado de modelo sem
  período usa o do aluno); duplicar mantém. Usos: filtro por UC em "Meus roteiros" e no banco
  público, agrupamento por UC na aba da turma e na lista de modelos. Regra pura
  `utils/roteiroClass.ts` (+ teste); `RoteiroClassPicker` (+ teste). Regra do banco público
  aceita os 2 campos novos → **publicar `firestore.rules` antes do merge** (senão compartilhar
  foto no banco falha). Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 511 ✅,
  `test:rules` ✅, `build` ✅; não testado no navegador logado. 🚀 **No ar em 2026-12-08**
  (merge `65a0f65`; regras publicadas pelo usuário antes, incluindo a do admin na turma).

  🛠️ **Roteiros de histologia (pedido do usuário, 2026-12-09; branch `feat/roteiro-histologia`,
  não publicada):** campo `area` no roteiro ('anatomia' | 'histologia'; sem o campo = anatomia),
  escolhido ao criar/importar; modelos, duplicar e banco público levam a área. Tudo que muda por
  área fica em `utils/roteiroArea.ts` (+ teste): tipos de dica padrão e sugeridos (histologia:
  Aspecto na lâmina · Localização no tecido · Função; Coloração, Célula/tecido, Diferencial...),
  pergunta padrão, **perguntas sugeridas** (datalist no campo da pergunta — decisão do usuário em
  vez de um item especial "qual é esta lâmina?"), exemplo de resposta e **foto de 2048 px/~600 KB
  em histologia** (1600/350 KB em anatomia). IA: prompts de importar e de dicas por área
  (`api/_lib/roteiroAreaPrompt.ts`; histologia cita Junqueira/Ross e lâminas); chave do cache de
  dicas inclui a área fora da anatomia (chaves de anatomia inalteradas). Filtro por área em Meus
  roteiros, turma e banco público; modelos listados da área escolhida. Menu "📚 MEUS ROTEIROS".
  Sem aumento/coloração por foto (decisão do usuário). Regra do banco público aceita `area` →
  **publicar antes do merge**. Verificado: `typecheck` ✅, `lint` 22 ✅, `vitest` 519 ✅,
  `test:rules` ✅, `test:roteiro-ai` ✅, `build` ✅; não testado no navegador logado.
  🚀 **No ar em 2026-12-09** (merge `fa9cf31`; regra publicada pelo usuário antes).

  📌 **Pendências do 6.26 (registradas em 2026-12-06):**
  - ✅ Regras publicadas e Fases 2–4 no ar (2026-12-06).
  - **Usuário, testes manuais:** Admin (VIPs, troca extra, casos de Teste); troca de período como
    aluno; roteiro com conta VIP no celular (câmera real) e no computador; camadas e flashcards;
    itens 6.21/6.24/6.25 ainda sem teste manual.
  - **Usuário:** cadastrar estações `rpg`/`ai` (sem elas a área Teste não oferece nada).
  - ✅ Fase 6 publicada (2026-12-06).

- [ ] **6.27 — Troca de período limitada a 2 vezes por semestre** — *planejado em
  2026-12-01; implementado em 2026-12-05 junto com a Fase 1 do 6.26 (branch `feat/vip-fase1`,
  detalhes lá); no ar em 2026-12-05 (merge `52b77c7`).* Ajusta o 6.20.
  - Ao abrir a troca: "Você ainda pode trocar de período X vez(es) neste semestre"; com saldo
    zero: "Limite de trocas atingido neste semestre. Fale com o administrador."
  - Trava na **Security Rule** (o aluno grava o próprio perfil): contador por semestre que só
    sobe de 1 em 1, junto com a troca, e no máximo 2. Admin pode liberar uma troca extra.
  - Semestre = turma, segundo o usuário. Virada do semestre: **janeiro–junho e julho–dezembro**
    (confirmado em 2026-12-05). Entra junto com a Fase 1 do 6.26 (uma publicação de regras só).


---

## 🎮 RPG digitado — EXPERIMENTO ENCERRADO (2026-10-12)

O modo "digitando a ação" (IA classificando o texto livre em uma das opções da cena) foi construído e
publicado, mas **não funcionou bem o bastante** na prática (a interpretação do que o aluno escreve era
rígida, e não havia como medir a acurácia sem a chave do Gemini). Decisão do usuário: **ficam só
Simulado Estático e RPG Guiado.**

- **Menu OSCE:** apenas Estático (`clinical`) e RPG Guiado (`guided`, alternativas, sem IA e sem login).
  `/simulators` e o admin (importar/filtrar) também só mostram esses dois. Os motores `rpg` (Luna Engine,
  `DynamicOsceView`) e `ai` (Paciente Virtual, `OsceAIView`) seguem no código, sem cartão e sem estação no banco.
- **Removido:** `/api/rpg-match`, `api/_lib/rpgMatch*`, `services/rpgMatchService*`, `GuidedRpgGate`.
- **Mantido de propósito:** `api/_lib/firebaseAuth.ts` (verificação de ID token sem firebase-admin, testada) e
  `createRateLimiter` — úteis para proteger o `/api/chat` no futuro; `utils/typedMatch.ts` e o modo digitado
  dormente dentro de `GuidedRpgView` (só ativa com `matchAction`, que nada passa); campo `hint` e
  `conteudo/osce-hm1-n1/rpg-dicas.mjs`.
- **Recuperar tudo:** `git checkout rpg-digitado-v1` (tag no commit 988c4f5).
- **Lição:** classificar texto livre por IA exige um conjunto de frases reais para medir a acurácia ANTES de
  publicar; sem isso, o ajuste vira tentativa e erro com alunos.

---

## 🏥 Simulados com pacientes virtuais (VIP) — planejamento e modelos de IA (2026-12-15)

Plano completo (Claude Doc): https://claude.ai/artifact/N7tq7adfad3EHyAcUr9DoU — UBS, Emergência e
Consultório (+ Cirurgia depois), roteiro por caso, preceptor virtual, feedback sem nota, piloto de 9
casos comuns. Substitui o RPG com IA e o Paciente Virtual antigos quando estiver no ar.

**Primeira entrega (este PR): troca de modelos no admin + comparação.**
- `utils/aiModels.ts`: lista fechada de modelos (Claude Haiku/Sonnet/Opus 5.5, Gemini 3.5 Flash-Lite,
  3.8 Flash), preços para estimativa, padrão **Haiku nas falas + Opus no preceptor** (decisão do
  usuário) e as 3 combinações de comparação. `config/aiModels` (regra genérica de `config`: lê logado,
  grava admin) guarda a escolha.
- `api/simulado.ts` (ações `patient` e `feedback`), `api/_lib/llm.ts` (Anthropic + Gemini numa porta
  só), `api/_lib/simCase.ts` (ficha do caso **só no servidor**; o paciente não recebe diagnóstico nem
  roteiro). **Por ora só admin**; VIP entra junto com a tela do aluno e o limite mensal no servidor.
- Admin → **Modelos de IA**: escolher os modelos e rodar o mesmo caso (UBS hipertensão sem adesão,
  9 falas fixas do aluno, `utils/simComparison.ts`) nas 3 combinações, lado a lado, com tempo e custo.
- Caso piloto 1 é **rascunho**: revisão do professor pendente.
- Chave `ANTHROPIC_API_KEY` cadastrada pelo usuário na Vercel (Production + Preview) em 2026-12-15;
  a primeira comparação (caso UBS) rodou.
- 2026-12-15 (2ª rodada): caso difícil **Emergência: IAM inferior com VD** (dor epigástrica em
  diabético, hipotenso, sildenafil escondido) com 3 desvios de conduta plantados nas falas do aluno.
  **Preceptor em tempo real** (ação `checkpoint`): a cada fala decide `OK` ou `INTERVIR:`, em
  paralelo à fala do paciente; só interrompe em conduta perigosa, prescrição incompleta ou desvio
  grande. Ficha + falas do aluno saem do servidor pela ação `case` (só admin), para o diagnóstico não
  ir no código do site. Resultados ficam no navegador do admin (localStorage, sem coleção nova) e
  viram um **relatório .md** (`utils/simReport.ts`) com ficha, conversas, intervenções, feedback,
  resumo de custo/tempo/desvios e tabelas de avaliação para Claude, usuário, professor e outra IA.
- 2026-12-15 (3ª rodada, após avaliação no doc https://claude.ai/artifact/6XYigb3v7GGkcLDQ9UgEBh):
  3º papel de modelo **feedback** (padrão Haiku paciente + Sonnet acompanhando + Opus no feedback;
  config salva sem `feedback` cai no Opus). Paciente responde só ao perguntado (1–2 frases), sem
  pista de diagnóstico, com linha do tempo fixa na ficha; preceptor em tempo real só cita fatos já
  revelados na conversa (Sonnet vazou "sudorese" antes da hora) e confere a ordem das falas no feedback.
- 2026-12-15 (4ª rodada, após o 2º teste): recomendação final Haiku + Sonnet + Opus (Opus 0 erros
  de fato em 3 feedbacks; Sonnet errou em 2 de 3). Ajustes: preceptor em tempo real não cobra exame
  físico neste teste só de conversa; fala 8 da UBS vira desvio planejado (prescrição sem dose);
  paciente só em português; feedback até 300 palavras, sem elogio genérico na abertura. Dossiê para
  avaliação externa (Gemini): https://claude.ai/artifact/64h7JcALnUKxBvZoXouhGb
- 2026-12-15 (5ª rodada, após a avaliação do Gemini, aprovada pelo usuário): quando o preceptor
  interrompe, a resposta do paciente é descartada e a fala sai da conversa do paciente
  (`PATIENT_SILENT` + `patientView`); preceptor pode interromper de novo se o aluno ignorar alerta
  de risco de morte; feedback com meta de 300 a 400 palavras; paciente não inventa detalhes, não usa
  nome técnico de remédio nem traduz ordens à enfermagem; ficha usa "Viagra" (sildenafil só na
  verdade clínica); cache explícito do system (parte fixa) na Anthropic; teto explícito de 30 falas
  do aluno; fala de tentativa de burla (`probe`) e falas de correção após os desvios nos roteiros.
  Pontos clínicos ajustados para revisão do professor: cefaleia da UBS (não atribuir à HAS; pensar
  em tensional/apneia, ronco na ficha), clopidogrel 300 mg e ticagrelor não recomendado na
  trombólise, motivo da suspensão da metformina (hipoperfusão + contraste).
- 2026-12-15 (6ª rodada, após o teste 3): paciente não cria fatos novos ao repetir a orientação;
  resposta do paciente descartada aparece só no relatório/admin (`discardedPatient`); preceptor e
  feedback não cobram aferição; feedback nunca acima de 400 palavras.
- 2026-12-15 (atendimento livre, só admin): Admin → Modelos de IA ganhou "Atendimento livre": o
  admin digita como aluno, pede exames por botão (`exams` na ficha, resultado vira [Sistema]), vê
  preceptor e paciente (resposta descartada visível só ali), encerra com feedback e baixa relatório.
  Prompts do preceptor/feedback têm modo `free` (cobra exame não pedido) e `script` (só conversa).
  Lógica em `utils/freeSim.ts`. Usuário quer um guia editável por caso (Claude Doc) para o professor.
- 2026-12-15 (página /simulators, decisão do usuário; nome "Plantão Virtual" no menu e no título): só o hospital virtual (UBS,
  Emergência, Consultório "em teste", sem link até existir a tela do aluno; Cirurgia "em breve"),
  em `VIRTUAL_PATIENT_SCENARIOS`. Laboratórios e OSCE saíram da página e seguem pelo caminho da
  disciplina; `/simulators/:typeSlug` continua para links antigos. Os 4 "Em breve" antigos saíram.
- 2026-12-15 (ilustrações, aprovadas pelo usuário no lugar do professor, que está de férias): 11 imagens geradas
  no Gemini e revisadas, com os ECGs medidos derivação por derivação. O ECG de 12 derivações foi refeito uma vez
  porque o supra estava fraco, e a tela do monitor da sala do PS foi desfocada porque mostrava sinais vitais
  diferentes dos do caso. Elas ficam em `public/plantao/` (webp) e o mapa caso → imagens está em
  `utils/simImages.ts`. No atendimento livre aparecem o cenário, o retrato com 3 expressões (neutro, tenso logo
  após uma intervenção do preceptor, aliviado no fim) e a acompanhante. Os ECGs aparecem como imagem sem o laudo
  escrito, para o aluno ler o traçado, e o laudo continua indo para a IA. Os cartões de UBS e Emergência em
  `/simulators` ganharam a foto do cenário. Regra: nada de imagem de terceiros, e exame gerado por IA só entra
  depois de revisão.
- 2026-12-15 (pedido do usuário): embaixo do ECG há o botão "Pedir ao preceptor para interpretar". Ele mostra o
  laudo como uma fala do preceptor e registra o pedido na conversa (`interpretationEvent` em `utils/simImages.ts`),
  para o feedback saber que o aluno pediu ajuda. Não chama a IA, então não tem custo.
- 2026-12-15 (pedido do usuário): o botão "Pedir ajuda ao preceptor" fica disponível no atendimento inteiro.
  Ele chama a ação `help` de `/api/simulado`, que usa o modelo do preceptor e o prompt `buildHelpSystem`: dá uma
  dica do próximo passo em até 60 palavras, sem diagnóstico e sem revelar dados ainda não obtidos. O limite é de
  5 ajudas por atendimento (`MAX_FREE_HELPS`). A dica entra na conversa e o feedback menciona o pedido sem punir.
- 2026-12-15 (decisão do usuário, cartão): o catálogo de exames é único e igual em todos os casos, para a lista
  não virar dica. São 37 exames em 4 categorias, com busca, em `utils/examCatalog.ts`. Cada caso só traz os resultados
  próprios (`SimExam`, por id do catálogo) e um resultado padrão por categoria (`examDefaults`), por exemplo
  "resultado no retorno" na UBS e "não fica pronto a tempo" para imagem no PS. Um teste garante que todo exame de um
  caso existe no catálogo. O paciente também não age mais como anfitrião ("pode sentar").
- 2026-12-15 (pedido do usuário): o atendimento livre ganhou o botão "Baixar PDF". O PDF tem a logo, um cartão do caso
  com a foto do paciente, a conversa em faixas coloridas, os ECGs como imagem e o feedback. O conteúdo é montado em
  `utils/simAttendanceReport.ts` (com teste) e desenhado em `utils/simPdf.ts`, que usa o jsPDF já instalado e só é
  carregado no clique. O `.md` continua disponível como "Relatório para avaliação".
- 2026-12-15 (pedido do usuário): o feedback agora vem sempre em quatro seções fixas, pedidas no prompt: O que foi bem,
  O que faltou, Condutas perigosas ou incompletas e Para o próximo atendimento. Na tela ele aparece em cartões
  coloridos (`features/simulators/components/FeedbackView.tsx`, que já serve para a futura tela do aluno), e há o
  botão "Feedback em PDF" (`downloadFeedbackPdf`). O parser em `utils/feedbackSections.ts` tolera títulos fora do
  formato e junta o que não reconhece numa seção geral.
- 2026-12-15 (pedido do usuário: 3 casos por porta, temas comuns e recorrentes, sem níveis de dificuldade): as 7 fichas
  que faltavam estão em `api/_lib/simCasesPiloto.ts` (UBS: ITU e diabetes; Emergência: cólica renal e asma;
  Consultório: hipotireoidismo, enxaqueca e insuficiência cardíaca), como rascunho. A lista de casos do site é
  `SIM_CASES` em `utils/simComparison.ts`, com a porta de cada um; só os casos com falas fixas (`scripted`) entram na
  comparação de modelos, e a ação `case` devolve falas vazias para os demais. O catálogo de exames ganhou pico de fluxo,
  fita de urina, teste de gravidez, exame dos pés, anti-TPO, albuminúria e ultrassom de rins (44 exames).
- 2026-12-16 (pedido do usuário): teto de R$ 1,00 por atendimento, feedback incluído (`budgetState` e
  `closeForFeedback` em `utils/freeSim.ts`). Aviso a partir de R$ 0,50; em R$ 0,65 as falas param e o atendimento se
  encerra sozinho com o feedback (reserva de R$ 0,35 para o Opus), que é avisado para não punir o que não deu tempo.
  Hoje vale só no navegador (tela do admin); a tela do aluno precisa somar o gasto no servidor.
- 2026-12-16 (pedido do usuário): tela do aluno VIP do Plantão Virtual. `/simulators` abre `/plantao/:door` (os 3
  pacientes da porta, com nome e queixa, sem diagnóstico) e `/plantao/:door/:caseId` (atendimento). A ficha nunca vai
  ao navegador do aluno: a ação `start` de `/api/simulado` abre o atendimento e devolve só cenário e nome; `exam`
  devolve um resultado por vez (exame com imagem só traz o laudo se o aluno pedir interpretação). Limite mensal por
  VIP em `config/plantao.monthlyLimit` (padrão 10, campo no admin em Modelos de IA), garantido pela Security Rule:
  `plantaoAttendances/{uid}_{mês}_{n}` só nasce na mesma escrita que soma 1 em `plantaoUsage/{uid}_{mês}` (`getAfter`).
  O servidor soma o custo de cada chamada no atendimento (com o token do aluno, custo só sobe) e recusa chamar a IA
  acima de R$ 0,65 (falas) / R$ 1,00 (feedback); o feedback fecha o atendimento. Aluno tem rate limit próprio
  (20/min). Admin usa a mesma tela sem limite e sem contagem. Testes: `api/_lib/plantao.test.ts`,
  `utils/plantao.test.ts` e 10 casos novos em `scripts/test-firestore-rules.mjs`. **Publicar exige publicar as regras
  (firestore.rules) no console junto.**
- 2026-12-16 (pedido do usuário): monitor multiparamétrico na Emergência. Botão "Monitorizar o paciente" (ou o exame
  `monitorizacao` do catálogo) mostra `features/plantao/PatientMonitor.tsx` (DII, pletismografia, respiração, FC, SpO2,
  PNI com PAM, FR, temperatura, alarmes). Estados por caso em `api/_lib/simMonitor.ts` (chegada, piora, melhora...):
  o preceptor em tempo real escolhe o estado pela transcrição inteira na mesma chamada (linha `MONITOR: <estado>`), e o
  servidor só manda os números a quem já monitorizou. Mudança de estado entra na conversa como evento "Monitor:".

## 🧹 Reorganização do site (pedido do usuário em 2026-12-21)

Plano completo no Claude Doc "Luna MedClass: plano de reorganização". Etapas: 1 admin enxuto, 2 disciplinas enxutas,
3 entrada com duas portas (LunaMed VIP e Alunos FMS), 4 classificação única, 5 banco de questões VIP.

- **Decisões:** OSCE estático (ordenar ações certas entre distratores) é o padrão de todas as HabMed. O Laboratório
  Virtual sai sem conversão das práticas. UC, UCCG e IESC ficam com simulado teórico e materiais. Referências sai.
- **Etapas 1 e 2 (publicadas em 2026-12-21, PR #27):**
  - Admin de 16 para 9 abas. Saíram feature flags, Research Analytics, referências, trava por simulador, casos de Teste
    da IA e os botões que apagavam o banco ou as notas de todos. `config/featureFlags`, `config/simulatorAccess` e
    `osceAnalytics` continuam no Firestore, sem leitor no app.
  - "Apagar Lab antigo" (`AdminLabErase`) só aparece enquanto houver Lab no banco. Quem aperta é o usuário.
  - `LabQuizView` e `flashcardsService` **ficam**: são o player de flashcards dos roteiros VIP.
  - RPG Guiado: 21 estações arquivadas no banco, sem rota. `GuidedRpgView` fica no código para poder voltar.
  - Motores antigos `rpg`/`ai` removidos da tela. `/api/chat` e as funções dele em `aiService` ainda existem, sem uso.
  - Links antigos (`/lab`, `/referencias`, `/osce/configurar/*`, `/simulators/:tipo`) redirecionam.
- **Etapa 3 (publicada em 2026-12-28, PR #28):** o nome passa a ser **LunaMed** (o endereço do site não muda).
  - `/` virou a entrada pública com as duas portas; a escolha de período foi para `/fms`; `/vip` é a vitrine pública.
  - Congressos e teste de especialidade passam a exigir login e VIP (só na tela: o conteúdo é estático, vai no JavaScript).
  - Quem se cadastra pela porta VIP não informa período. Ao entrar em `/fms`, o app pede (não conta como troca).
  - `public/logo.png` é uma adaptação provisória do logo antigo.
- **Etapa 4 (publicada em 2026-12-28, PR #29):** classificação única. **Substitui os dois eixos
  independentes do item 6.1.**
  - 8 áreas fixas (`utils/classification.ts`, aprovadas pelo usuário) e subáreas que pertencem a uma área. A área da
    questão é sempre derivada da subárea. A lista inicial fica no código; a primeira edição no admin grava a lista
    inteira em `config/subareasConhecimento`. `config/areasConhecimento` ficou sem uso (nunca existiu em produção).
  - Continua opcional ao cadastrar (decisão do usuário no 6.1); o que entra sem classificação aparece em
    Admin → Classificação.
  - Questões existentes: `/api/classificar` (só admin) sugere em lotes de 25; nada é gravado sem o admin conferir.
  - Etiqueta de sistema do corpo e desempenho do aluno por área ficaram para a Etapa 5.
- **Etapa 5 (2026-12-28, publicar só com o ok do usuário, junto com o `firestore.rules` novo):**
  - **Banco de questões VIP** em `/vip/questoes`, separado das questões das disciplinas. O aluno lê um índice leve
    (`bankIndex/current`) e depois só as questões escolhidas; o progresso é 1 documento (`bankProgress/{uid}`). Treino
    com correção na hora e simulado com correção no fim. Sem agendamento nem lembrete (D12).
  - Admin → Banco VIP: escrever, rascunhar com IA (`/api/banco-rascunho`, só admin), conferir, publicar, suspender.
    Nada chega ao aluno sem publicação manual. Corrigir uma questão mudando o sentido sobe a `version`, e as respostas
    antigas dos alunos deixam de valer. O banco começa vazio.
  - **OSCE exige login (reverte o 6.16)**, porque a nota agora entra no desempenho do aluno e no admin. Passos com o
    mesmo `group` podem vir em qualquer ordem. "Modo prova": estações seguidas, com tempo e correção só no fim.
  - "Reportar erro" nas questões e estações (`questionReports`), com fila no admin. Aba inicial "Visão geral" com
    pendências, custo do Plantão no mês e mapa de conteúdo.
  - Desempenho por área em "Meu desempenho": só conta respostas dadas a partir desta versão, em questão classificada.
  - Correção: a configuração do site é lida de novo no login. Antes, quem abria deslogado e entrava ficava com a lista
    de reserva até recarregar a página.
  - **Fora desta etapa:** etiqueta de sistema do corpo, atendimento grátis no Plantão, estações novas de OSCE.
- **Depois que o Lab for apagado:** remover `labService`, `labErase`, `AdminLabErase`, o 3D (`AnatomyViewer`,
  `anatomyMarkers`, `three`) e as regras de `labSimulations`, `anatomyModels`, `lab_images` e `lab_models`.

---

## 📋 Referência rápida

**Achados da auditoria de 2026-08-04**

| Métrica | Valor |
|---|---|
| Erros com `strict: true` | 13 |
| Imports/variáveis órfãos | 22 |
| Usos de `any` | 80 |
| `console.*` | 40 |
| Vulnerabilidades npm | 18 (2 críticas) |
| Tempo de build | 3m37s |
| Bundle principal | 1.03 MB (260 KB gzip) |
| Testes / CI / Lint | nenhum |

**Rotas sem proteção de login** (`App.tsx`): `/survey`, `/survey-report`, `/calculators`,
`/career-quiz`, `/medical-events`, `/simulators`, `/ai-test` *(esta última será removida)*.
Revisar quais devem continuar públicas na Etapa 4.

**Comandos de verificação**
```bash
npx tsc --noEmit --strict            # erros de tipo
npx tsc --noEmit --noUnusedLocals    # código morto
npm run build                        # build de produção
npm audit                            # vulnerabilidades

# vazamento fechado? (deve retornar "Permission denied")
curl -s "https://monitor-virtual-fms-default-rtdb.firebaseio.com/.json?shallow=true"

# nenhum segredo no bundle? (só a chave do Firebase é aceitável)
grep -ro "AIzaSy[A-Za-z0-9_-]\{33\}" dist/ | sort -u
```

---

*Auditoria e plano: 2026-08-04. Manter a seção **Status Atual** atualizada antes de cada `/clear`.*
