# CLAUDE.md — Diretrizes do projeto

Leia este arquivo como primeira ação em qualquer tarefa. Atualize-o ao final
de toda mudança relevante na arquitetura, decisões de stack ou convenções.
Se este arquivo não existir ainda, crie-o antes de prosseguir e pergunte ao
usuário sobre as convenções que faltam em vez de assumi-las.

## 1. Prioridade entre princípios

Quando dois princípios colidirem, siga esta ordem:

1. Segurança (OWASP) — nunca é sacrificada por simplicidade ou prazo.
2. KISS — prefira a solução mais simples que resolve o problema.
3. SOLID — aplique só quando o ganho de manutenibilidade for real; não
   force abstração para um caso de uso único.
4. Clean code — nomes claros, funções pequenas, baixo acoplamento.

Use o contexto do próprio código como base. Extrapole padrões novos apenas
quando o código existente não oferecer um exemplo aplicável.

## 2. Comunicação com o usuário

- Quando o escopo estiver vago, a observação não estiver coberta pelo pedido,
  ou uma adição parecer relevante, pergunte antes de assumir.
- Ao propor código vindo da solicitação do usuário, não confie cegamente:
  valide viabilidade, segurança e confiabilidade antes de finalizar o plano.
  Se encontrar um problema, explique o risco e sugira alternativa.
- Substitua emojis por ícones do pacote já instalado no projeto (ex: Tabler,
  Lucide — verifique qual está disponível antes de usar).

## 3. Testes

- Use specs/ com o framework de teste já configurado no projeto (verifique
  package.json / config antes de assumir Jest — pode ser Vitest, Pytest etc.)
  como base para critérios de aceite.
- Se não existir spec para a funcionalidade, planeje a criação da spec junto
  com a implementação, não depois.

## 4. Orquestração de modelos e agentes

- Use o modelo mais leve disponível (ex: Sonnet) para exploração, leitura de
  código e tarefas de baixa complexidade.
- Reserve o modelo mais robusto (ex: Opus) para planejamento extenso ou
  tarefas de alta complexidade/risco.
- Delegue a agentes quando a tarefa envolver múltiplas frentes paralelas.
- Otimize tokens ativamente: prefira grep/busca direcionada a ler arquivos
  inteiros, resuma contexto já explorado antes de repassá-lo, e evite reler
  arquivos sem necessidade.

## 5. Arquitetura de dados

- Aplique SSoT (Single Source of Truth) sempre que o escopo permitir:
  - Preferencialmente backend first, com payloads read-only no frontend.
  - Onde não for viável, use SSoT's locais centralizados (um único módulo/
    store responsável pelo dado, nunca duplicado).

## 6. Estilo de código

- Python: siga o Zen do Python quando o projeto for majoritariamente Python.
  Não force PEP 20 em stacks de outra linguagem.
- Comentários: antes de adicionar um comentário, pergunte-se — "isso é
  relevante para quem ler a codebase depois, ou é só uma observação pontual
  desta tarefa?" Se for pontual, descarte.

### 6.1. TypeScript

Quando o projeto utilizar TypeScript, trate o sistema de tipos como parte da
arquitetura — não apenas como documentação.

- `any` é proibido por padrão. Não utilize `any` para contornar erros de
  tipagem ou acelerar implementação.
- Quando o tipo for genuinamente desconhecido, prefira `unknown` e faça o
  narrowing/validação necessário antes do uso.
- Evite type assertions (`as`) quando uma inferência, type guard ou
  validação puder resolver o problema. Nunca use casts apenas para silenciar
  o compilador.
- Não use `@ts-ignore` ou `@ts-nocheck`. Se houver uma exceção inevitável,
  explique o motivo e prefira `@ts-expect-error` com justificativa.
- Evite duplicar definições de tipos para representar o mesmo domínio.
  Defina uma fonte canônica e derive os demais tipos quando possível.

### Modelos e domínio

- Crie models/types para entidades e conceitos relevantes do domínio.
- Não crie interfaces ou abstrações apenas por antecipação ("talvez
  precisemos disso depois"). Tipos devem representar necessidades reais do
  domínio, contratos ou fronteiras da aplicação.
- Diferencie claramente, quando aplicável:
  - Domain Model — representação das regras e conceitos do domínio.
  - DTO — contrato de entrada/saída entre fronteiras.
  - Persistence Model — representação específica do banco/ORM.
  - View/UI Model — representação necessária exclusivamente pela interface.
- Não reutilize automaticamente o model do banco como contrato público da
  API ou como estado da UI. Faça isso apenas quando as responsabilidades
  forem realmente idênticas.

### Schemas e validação

- TypeScript não valida dados em runtime. Todo dado que atravesse uma
  fronteira não confiável deve ser validado em runtime.
- Considere fronteiras externas:
  - requests HTTP;
  - query params e route params;
  - webhooks;
  - variáveis de ambiente;
  - respostas de APIs externas;
  - dados persistidos quando sua integridade não puder ser garantida.
- Use o mecanismo de schema/validação já adotado pelo projeto (ex: Zod,
  Valibot, Yup, class-validator). Não introduza uma nova biblioteca sem
  necessidade.
- Quando possível, derive tipos TypeScript dos schemas para evitar
  divergência entre validação runtime e tipagem estática.
- Schemas devem ser a fonte de verdade para contratos que exigem validação
  runtime.

### Inferência e simplicidade

- Prefira inferência quando o tipo for óbvio pelo contexto.
- Declare tipos explicitamente em APIs públicas, contratos, retornos
  complexos e pontos onde isso melhora a legibilidade.
- Não crie tipos excessivamente genéricos ou condicionais quando uma
  estrutura simples e explícita resolver o problema.
- Tipagem deve aumentar segurança e compreensão — não transformar código
  simples em metaprogramação.

## 7. Design / UI / UX

- Qualquer tarefa que envolva design, UI, UX ou alteração visual deve
  consultar a skill de design correspondente antes de implementar. Não pule
  essa etapa mesmo em ajustes aparentemente pequenos.
- Padrão de qualidade visual (vale para toda tela nova ou alterada): nada aparece,
  some ou muda de tamanho de forma seca. Campos condicionais, painéis e blocos
  que abrem/fecham usam transição suave (ex.: `components/Collapsible.tsx`, que
  anima a altura em vez de alternar `hidden`/`display`). Toda animação respeita
  `motion-reduce`, o conteúdo fechado fica `inert` (sem foco nem leitura de tela)
  e a transição não pode cortar o anel de foco. Antes de criar uma animação nova,
  reutilize o componente existente.

## 8. Fluxo Git

### Antes de começar qualquer tarefa

1. Verifique se a branch atual está atualizada em relação a dev.
2. O projeto não usa IDs de task. Não peça nem invente ID.

### Branches

- `main` recebe apenas releases via PR a partir de `dev`; `dev` é a base de
  integração. Novas branches saem de `dev`.
- Padrão: type/compact-name (ex: fix/render-bug)
- Nomes compactos, sem descrições longas.

### Commits e Pull Requests

- Formato: type(target): descrição curta
  (ex: fix(engine): corrigido bug de renderização no form)
- Título sempre compacto; detalhes específicos vão na descrição do commit/PR,
  não no título.
- Todo commit/PR é escrito em pt-br.
- Nunca inclua co-author ou menções como "Generated with Claude" em
  commits ou PRs — isso é proibido.

## 9. Manutenção deste arquivo

Ao final de qualquer mudança que afete:
- decisões arquiteturais,
- convenções de código,
- estrutura de pastas,
- ou stack/ferramentas usadas,

atualize este CLAUDE.md na mesma tarefa, não depois.

## 10. CSS, SCSS, Bootstrap e Tailwind

Antes de criar ou alterar estilos, identifique qual abordagem de estilização já é utilizada no projeto. Não introduza uma nova solução de CSS apenas por preferência pessoal.

### Regra geral

* Respeite a estratégia de estilização existente no projeto.
* Não misture Tailwind, Bootstrap, CSS Modules, SCSS ou styled-components arbitrariamente.
* Antes de criar estilos globais, verifique se o componente pode ser estilizado localmente.
* Evite duplicação de regras visuais. Se um padrão já existir, reutilize-o.
* Não use `!important`, exceto quando necessário para sobrescrever comportamento de bibliotecas externas e não houver alternativa arquitetural adequada.
* Evite valores mágicos repetidos para cores, espaçamentos, breakpoints, sombras ou tamanhos. Utilize tokens, variáveis ou a configuração do framework quando disponíveis.
* Prefira classes semânticas e reutilizáveis a seletores excessivamente dependentes da estrutura HTML.
* Não estilize elementos com base em tags (`div div div`, `button > span`, etc.) quando uma classe ou componente específico puder representar a intenção.
* Evite especificidade excessiva. Não crie CSS que exija uma cadeia maior de seletores para ser sobrescrito.

### Responsividade

* Toda alteração visual deve considerar os breakpoints e comportamentos responsivos já definidos pelo projeto.
* Não crie breakpoints arbitrários quando o projeto já possuir uma escala definida.
* Prefira uma abordagem consistente com o projeto (`mobile-first`, `desktop-first` etc.).
* Não use dimensões fixas quando o layout exigir adaptação ao conteúdo ou à viewport.
* Teste comportamentos em telas pequenas e grandes quando a alteração afetar layout, navegação ou componentes estruturais.

### Acessibilidade visual

* Não remova `outline` ou indicadores de foco sem fornecer uma alternativa acessível.
* Estados de `hover` não devem ser a única forma de comunicar uma ação ou estado.
* Garanta contraste adequado entre texto e fundo.
* Estados `disabled`, `loading`, `error`, `focus` e `active` devem seguir os padrões visuais existentes.
* Não comunique informações exclusivamente por cor.

---

### Tokens de cor e contraste (padrão visual)

Cores em três camadas, definidas em `@theme` (`apps/web/src/index.css`):

1. **Primitivas** — a paleta do Tailwind (`orange-50…900`, `teal`, `amber`, `red`).
2. **Semânticas** — `brand` (orange-700), `brand-hover`/`brand-strong` (800), `brand-soft` (100),
   `brand-faint` (50), `success`/`success-strong`/`success-soft`/`success-faint` (teal; não use
   `emerald`/`green`), `warning` (âmbar), `danger` (vermelho).
3. **Componentes** — usam só os nomes semânticos (`bg-brand`, `text-brand-strong`), nunca a cor crua da marca.

Botões (e o item ativo do menu) são em pílula: `rounded-full`; campos, cards e acordeões mantêm cantos
arredondados. Os controles de quantidade do ingrediente no `DishForm` também têm 44 px.

Três regras fixas: texto com contraste mínimo de 4,5:1 (WCAG AA; por isso o botão primário é
`#C2410C`, branco sobre ele dá 5,18:1, e não `#EA580C`, 3,56:1); alvo de toque de 44 px; ícone sem
texto tem `aria-label`. Chips de status usam fundo pastel com texto escuro (Pronto = teal, Em preparo =
âmbar, Atrasado = vermelho).

---

### SCSS / Sass

Quando o projeto utilizar SCSS:

* Use variáveis, mixins e funções apenas quando reduzirem repetição ou centralizarem regras relevantes.
* Não crie mixins para abstrações utilizadas apenas uma vez.
* Evite nesting profundo. Como regra, mantenha o aninhamento no menor nível possível.
* Não replique estruturas inteiras do HTML dentro do SCSS.
* Prefira organização por componente ou domínio em vez de grandes arquivos globais monolíticos.
* Use variáveis SCSS apenas para valores que pertençam ao sistema de estilos e não sejam melhor representados por CSS Custom Properties.
* Quando um valor precisar ser alterado dinamicamente em runtime, prefira CSS Custom Properties (`--variavel`) em vez de variáveis SCSS.
* Evite `@extend` quando ele produzir seletores difíceis de prever ou acoplamento entre componentes.
* Não use arquivos SCSS globais como depósito de correções pontuais.

Exemplo a evitar:

```scss
.page {
  .container {
    .content {
      .card {
        .title {
        }
      }
    }
  }
}
```

Prefira estilos com baixo acoplamento à estrutura:

```scss
.card {
}

.card__title {
}
```

---

### Tailwind CSS

Quando o projeto utilizar Tailwind:

* Use as utilities do Tailwind como abordagem principal de estilização.
* Não crie CSS customizado para algo que já possua uma utility clara e consistente no Tailwind.
* Não introduza valores arbitrários repetidamente (`w-[347px]`, `mt-[13px]`, etc.) quando o design puder utilizar a escala existente.
* Se um valor arbitrário precisar ser reutilizado, avalie adicioná-lo à configuração/tokens do projeto.
* Não extraia componentes apenas porque uma sequência de classes está longa. Extraia quando houver reutilização, responsabilidade própria ou ganho real de legibilidade.
* Para padrões visuais reutilizados em múltiplos componentes, prefira abstrações compatíveis com a arquitetura do projeto: componentes, variantes ou utilities centralizadas.
* Não use `@apply` como substituto indiscriminado para escrever CSS tradicional.
* Preserve a consistência da escala de espaçamento, tipografia, cores, radius e breakpoints configurada no projeto.
* Antes de adicionar novas cores, tamanhos ou tokens à configuração, verifique se já existe um equivalente.

Classes devem continuar legíveis. Quando a complexidade visual tornar o JSX difícil de manter, considere separar variantes ou criar um componente dedicado — não apenas mover todas as classes para outro lugar.

---

### Bootstrap

Quando o projeto utilizar Bootstrap:

* Utilize primeiro os componentes, utilities e tokens fornecidos pela versão já instalada.
* Não recrie manualmente componentes que o Bootstrap já fornece sem necessidade.
* Não misture versões diferentes do Bootstrap.
* Antes de sobrescrever estilos do Bootstrap, verifique se existe uma variável Sass, CSS Custom Property ou API oficial de customização adequada.
* Evite sobrescrever componentes globalmente quando a alteração for específica de uma única tela ou componente.
* Não altere diretamente arquivos da biblioteca.
* Utilize o sistema de grid e breakpoints do Bootstrap de forma consistente com o restante do projeto.
* Ao customizar componentes, preserve estados de acessibilidade e comportamento nativo fornecidos pela biblioteca.

---

### Convivência entre tecnologias

Se o projeto possuir mais de uma solução de estilização:

* Não escolha automaticamente a tecnologia preferida pelo agente.
* Identifique qual solução é responsável pelo módulo que está sendo alterado.
* Novos componentes devem seguir o padrão predominante da área correspondente.
* Não migre CSS/SCSS/Bootstrap para Tailwind, ou vice-versa, dentro de uma task não destinada explicitamente à migração.
* Migrações de sistema de estilos devem possuir escopo explícito, estratégia incremental e critérios de compatibilidade.

---

### Qualidade e manutenção

Antes de considerar uma alteração visual concluída, verifique:

* existência de estilos duplicados;
* responsividade;
* estados interativos;
* foco e acessibilidade;
* regressões em componentes compartilhados;
* uso consistente dos tokens e convenções existentes;
* ausência de `!important` desnecessário;
* ausência de valores mágicos repetidos;
* compatibilidade com o sistema de estilos já adotado pelo projeto.

Se uma mudança visual alterar componentes compartilhados, avalie o impacto em todas as telas consumidoras antes de finalizar.

## 11. Banco de dados: expand/contract

Também chamado de *parallel change*. Toda alteração de banco mantém
retrocompatibilidade com a versão anterior do código e **não exige backfill**.
Cada fase é implantável sozinha.

### Fases

1. **Expand** — só adiciona: coluna/tabela/campo novo **nullable ou com
   default**, índice novo. Nunca renomeie, remova nem torne obrigatório o que
   já existe. O código antigo continua funcionando sem mudanças.
2. **Migrate** — o código passa a escrever no novo (e, se preciso, nos dois). A
   leitura tolera a ausência do novo: usa o default ou cai no campo antigo.
   Registros antigos são lidos assim, sem backfill obrigatório.
3. **Contract** — remover o antigo só num ticket posterior, quando nenhum
   leitor ou escritor depender dele, e com decisão explícita do usuário.
   **Esta task nunca faz o contract.**

### Regras

- Rename = adicionar o campo novo + escrever nos dois + remover o antigo num
  ticket futuro.
- Mudança de tipo = campo novo com o tipo novo; o antigo permanece.
- Proibido na mesma release: `DROP`, rename destrutivo, `NOT NULL` sem default
  sobre coluna com dados, mudança de tipo in-place.
- Migrations idempotentes e, quando possível, reversíveis.
- Constraint nova só em dado novo ou com default seguro; nunca assuma que os
  registros antigos já cumprem a regra.
- Se parecer impossível evitar um backfill, pare e pergunte ao usuário; não
  improvise.

### Antes de concluir

- O código da versão anterior continua funcionando com o schema novo?
- Registros antigos são lidos corretamente (default/fallback), sem script de
  dados?
- Nada foi removido, renomeado ou tornado obrigatório?
- Se algo ficou para o contract, está registrado como follow-up para um ticket
  futuro?

## 13. Stack do projeto

Monólito modular em TypeScript, entregue como PWA.

- Monorepo: pnpm workspaces, com pacote compartilhado de schemas e tipos.
- Front: React + Vite (PWA) e Tailwind CSS. Este é o único sistema de
  estilização do projeto.
- Back: NestJS, módulos por domínio (pedidos, mesas, cardápio, cobrança).
- Tempo real: WebSocket (Socket.IO).
- Banco: PostgreSQL + Prisma. Migrations seguem a seção 12.
- Validação: Zod, com tipos derivados dos schemas.
- Testes: Vitest (unitário e integração) e Playwright (E2E), com specs em `specs/`.
- Infra: Docker + PostgreSQL gerenciado.

Diretrizes de arquitetura:

- Multi-tenant desde o início: todo registro pertence a um `restaurant_id`.
- Autenticação por sessão com cookie `HttpOnly` e permissões por papel
  (garçom, cozinheiro, caixa, gerente/admin).
- O PWA deve enfileirar pedidos localmente quando offline e reenviá-los ao
  reconectar.
- Fora do MVP: NFC-e e Pix. Modelar a cobrança para aceitá-los depois.

Estrutura e convenções do scaffold:

- `apps/api` (NestJS, CommonJS), `apps/web` (React + Vite + Tailwind v4 + PWA) e
  `packages/shared` (schemas Zod e tipos derivados, buildado com tsup).
- TypeScript fixado em 5.9 (TS 7 não tem a compiler API que o tsup precisa).
- Prisma 7: `prisma.config.ts` lê o `.env` da raiz; o client é gerado em
  `apps/api/src/generated` (não versionado) e usa o adapter `pg`.
- Variáveis de ambiente validadas com Zod em `apps/api/src/env.ts`.
- Front: ícones com `lucide-react`; tokens de cor da marca em `@theme`
  (`apps/web/src/index.css`); navegação por hash (`#/atendente`, `#/cozinha`).
- Front consome a API: `api/client.ts` (fetch + Zod), `realtime/socket.ts`
  (Socket.IO) e `store/remote-store.ts` (estado do servidor, recarregado a cada
  reconexão). Stores de domínio em `orders/` e `restaurant/`. O Vite faz proxy de
  `/api` e `/socket.io` para a API (mesma origem, funciona no celular via LAN).
- API sob o prefixo `/api`; módulos `menu`, `orders`, `restaurant` e `realtime`
  (gateway Socket.IO). Eventos em `REALTIME_EVENTS` (`packages/shared`).
  O servidor é a fonte da verdade: valida mesa e itens e resolve nomes pelo
  cardápio.
- Autenticação: sessão em cookie `HttpOnly` + `SameSite=Lax` (`fs_session`),
  token aleatório guardado só como hash SHA-256 na tabela `sessions` (12 h).
  Senhas com scrypt (`auth/password.ts`). Guards globais: `OriginGuard`
  (anti-CSRF) e `AuthGuard` (sessão + `@Roles`; rotas abertas só com
  `@Public()`). Login com limite de tentativas em memória.
- Fila offline (`apps/web/src/offline/outbox.ts`): todo pedido do atendente
  passa pela fila local (localStorage por usuário) e é enviado na hora quando há
  rede. O `id` do pedido é gerado no cliente e o `POST /orders` é idempotente
  por esse `id` (reenvio devolve o pedido já criado). Falha de rede, 5xx, 401,
  408 e 429 mantêm o pedido pendente (reenvio ao reconectar e a cada 15 s);
  outras rejeições 4xx viram "falho", com o motivo, para o atendente decidir.
  Logout fica bloqueado com pedidos pendentes.
- Mesa aberta: o atendente abre a mesa com o nome do cliente (obrigatório, até 40
  caracteres) antes de enviar pedidos e a fecha manualmente. Tabela
  `table_sessions`; `orders.tableSessionId` é opcional (pedidos antigos ficam sem
  cliente, sem backfill). `openTableKey` (`restaurante:mesa`, nulo ao fechar) é
  `@unique` e garante uma sessão aberta por mesa. `POST /table-sessions` é
  idempotente pelo `id` do cliente; sem `tableSessionId`, `POST /orders` usa a mesa
  aberta e recusa se não houver. Evento `REALTIME_EVENTS.tableSessionsChanged`.
  A fila offline guarda dois tipos de entrada (`order` e `open_table`), enviados
  em ordem; entradas antigas sem `kind` são lidas como pedidos. Fechar mesa exige
  conexão e é bloqueado com pedidos da mesa na fila.
- Comandas: cada pessoa da mesa tem uma comanda (`guest_checks`, nome obrigatório
  até 40 caracteres). Abrir a mesa cria a primeira com o nome informado;
  `POST /table-sessions/:id/checks` adiciona outras (idempotente pelo `id` do
  cliente). `orders.checkId` é opcional: sem ele vale a única comanda aberta e, com
  mais de uma, o servidor exige `checkId`. Mesas abertas antes das comandas têm
  `checks` vazio e seus pedidos ficam sem comanda (nome vem da mesa), sem backfill.
  Fechar a comanda não encerra as outras; fechar a última fecha a mesa, e fechar a
  mesa fecha todas. A fila offline também guarda `add_check`; fechar comanda ou mesa
  exige conexão.
- Reservas de mesa: `reservations` (nova tabela, só expand) guarda mesa, nome do cliente (até 40),
  `partySize` (1 a `RESERVATION_PARTY_MAX` = 50), `reservedAt` (instante; o cliente converte data e hora
  locais), telefone e observação opcionais, `status` (`active`, `seated`, `cancelled`), `createdById`
  (gravado pelo servidor) e `tableSessionId` (sem FK, preenchido ao atender). `/reservations` (garçom e
  gerente; lista só as ativas, por horário; qualquer um deles cria e cancela, e cancelar é idempotente) com
  o evento `REALTIME_EVENTS.reservationsChanged`; não há duração nem conflito de horário, e uma reserva
  vale até ser atendida ou cancelada (as que passam do horário ganham o aviso "Passou do horário").
  A criação recusa horário passado (tolerância `RESERVATION_PAST_TOLERANCE_MS`) e mesa inexistente, e é
  idempotente pelo `id` do cliente. Atender: `openTableSessionInputSchema` aceita `reservationId` e o
  servidor, depois de abrir a mesa, marca a reserva como `seated` só se estiver ativa e for da mesma mesa
  (senão ignora, nunca impede a abertura); como o campo vai na fila offline (`open_table`), abrir a partir da
  reserva funciona sem rede. No atendente há a aba `#/atendente/reservas` (`ReservationsScreen`: formulário,
  lista por dia, "Abrir mesa" e cancelar com confirmação) e, em "1. Mesa", a mesa livre com reserva hoje
  mostra o horário (`reservationsTodayFor`, shared) e o painel oferece "Abrir para NOME"; abrir com outro
  nome pede confirmação, sem bloquear. `useActiveReservations` esconde as reservas já na fila para abertura.
- Quem fecha a mesa: qualquer garçom adiciona pedidos e comandas a uma mesa aberta, mas só
  quem a abriu ou o gerente fecha a mesa ou qualquer comanda dela (403 no servidor; a UI
  esconde os botões). `table_sessions.openedById` (opcional, sem backfill) é gravado pelo
  servidor a partir da sessão; mesas antigas, sem autor, só o gerente fecha. A regra única
  é `canCloseTableSession` em `packages/shared`, usada pela API e pelo painel do atendente.
- Consumo ao fechar: antes de confirmar o fechamento da mesa ou da comanda, o atendente vê os
  itens consumidos e o total. O cálculo é do servidor: `GET /table-sessions/:id/bill`
  (`?checkId=` para uma comanda; garçom e gerente, filtrado pelo restaurante) soma todos os
  pedidos, em qualquer status, usando o preço gravado no pedido (`unitPriceCents`).
  A agregação pura fica em `table-sessions/table-bill.ts` e o contrato em `table-bill.ts` (shared).
  Itens sem preço (pratos antigos) não entram no total, que vira "parcial" e é sinalizado;
  pedidos ainda não entregues também geram aviso, mas nenhum dos dois bloqueia o fechamento. O
  botão de confirmar só habilita com o consumo carregado (`useTableBill` + `BillSummary`,
  passo `ConfirmClose` do painel); sem conexão não há fechamento, como antes.
- Pagamento ao fechar: vale para todos os restaurantes, com o Financeiro ligado ou não. `payments`
  (tabela nova, só expand; `PaymentMethod`: pix, credit, debit, cash, meal_voucher) guarda uma linha por
  forma (pagamento dividido, até `MAX_PAYMENTS_PER_CLOSE` = 5), com `checkId` (nulo ao fechar a mesa
  inteira) e `createdById` gravado pelo servidor. `POST /table-sessions/:id/close` e
  `.../checks/:checkId/close` aceitam corpo opcional `{ payments }` (`closeTableInputSchema`, shared);
  sem corpo fecha como antes (cliente antigo) e não grava nada. Com pagamentos, o servidor recalcula o
  valor a pagar (`amountDueCents`: a comanda, ou, na última comanda aberta e no fechamento da mesa, as
  comandas ainda abertas mais os pedidos sem comanda; comandas já fechadas foram pagas) e exige soma
  igual (400 com os dois valores); o total enviado pelo cliente não existe. Fechamento e pagamento
  ficam na mesma transação; reenvio de conta já fechada passa sem gravar de novo. `GET /bill` devolve
  `dueCents`. No atendente, `PaymentForm` (+ `payments/payment-lines.ts`, lógica pura) aparece no passo
  de confirmação, com divisão em várias formas e o restante já preenchido. Histórico: `Order` expõe
  `payments` e `paymentScope` (`check` ou `table`), montados no servidor por `orderPayments`
  (`orders/order.mapper.ts`): vale o pagamento da comanda do pedido e, sem ele, o da mesa inteira; vazio
  em balcão, mesa aberta e contas antigas. O histórico do Controle mostra "Pago na comanda/mesa: Pix R$ x
  + ...", e o `orders-store` recarrega os pedidos a cada `tableSessionsChanged` (o pagamento nasce depois
  do último evento do pedido). Estorno e pagamento de pedido de balcão não existem ainda.
- Autor do pedido e aviso de pronto: `orders.createdById` (opcional, sem backfill)
  é gravado pelo servidor a partir da sessão, nunca do cliente; `Order` expõe
  `createdById` e `createdByName` (nulos nos pedidos antigos) e o histórico mostra o
  atendente. `orders/ready-notifications.ts` observa o store de pedidos e, quando um
  pedido criado pelo usuário logado muda para "pronto" depois de conhecido, empurra
  um aviso para `notifications/notices-store.ts` (regra pura em `orders/ready-rule.ts`).
  `NoticeToasts` mostra os avisos (10 s, dispensáveis, `aria-live`) nas telas do
  atendente. O evento em tempo real continua indo a todo o restaurante; o filtro por
  autor é no cliente.
- Entrega: o status `delivered` vem depois de `ready`. A cozinha avança só até
  "pronto" (`PATCH /orders/:id/advance`, `nextOrderStatus` termina em `ready`); a
  entrega é `PATCH /orders/:id/deliver`, de garçom e gerente, e o servidor só aceita
  de quem criou o pedido ou do gerente (pedidos antigos, sem autor, só do gerente).
  É idempotente. Pedido entregue some de "Pedidos enviados" e da coluna de prontos
  da cozinha e continua no histórico. Marcar como entregue exige conexão.
- Quem avançou o pedido: `orders.advancedById` (opcional, sem backfill) guarda quem fez o último
  avanço de status na cozinha (`PATCH /orders/:id/advance`), gravado pelo servidor a partir da
  sessão. `Order` expõe `advancedByName` (nulo antes do primeiro avanço e nos pedidos antigos) e o
  histórico do Controle mostra "Cozinha: nome". A entrega (`deliver`) não altera esse campo.
- Pedido de balcão (retirada, sem mesa): o `POST /orders` aceita `counterName` (nome do cliente,
  até `COUNTER_NAME_MAX_LENGTH` = 40, obrigatório) no lugar de `table`; ou vem um, ou o outro, e o
  de balcão não traz `tableSessionId` nem `checkId` (`createOrderInputSchema` recusa). Não há mesa
  aberta, comanda nem fechamento: o pedido termina ao ser entregue (`deliver`, mesma regra). Banco:
  `orders.table` virou opcional (`DROP NOT NULL`, nulo no balcão) e `orders.counterName` é novo e
  opcional; pedidos antigos seguem como pedidos de mesa, sem backfill. `Order` expõe `table`
  (nulo no balcão) e `counterName`, e `customerName` cai no `counterName`. O texto do lugar vem de
  `orderPlaceLabel` (shared: "Mesa 3" ou "Balcão"), usado na cozinha, nos enviados, no histórico, no
  aviso de pronto e na fila offline. No atendente, o botão "Balcão" da seção "1. Mesa" pede o nome do
  cliente. O consumo ao fechar (`/bill`) só soma pedidos de mesa.
- Super admin e restaurantes: o papel `super_admin` (fora de `staffRoleSchema`, então a
  equipe de um restaurante nunca o cria) administra a plataforma e não opera dentro de
  nenhum restaurante. Ele fica ancorado no restaurante interno `PLATFORM_RESTAURANT_ID`
  (criado no bootstrap, escondido da lista), para `restaurantId` seguir obrigatório em
  `users`/`AuthUser`. O primeiro vem de `SEED_SUPER_ADMIN_*` no `.env`. `/platform/restaurants`
  (`@Roles('super_admin')`) lista, cria (restaurante vazio, sem cardápio, + primeiro
  gerente, senha só como hash), edita (nome e mesas) e desativa (`restaurants.active`,
  default true): desativar apaga as sessões, derruba os sockets, o login responde 403 e
  `SessionService.validate` recusa. Tela `#/plataforma`. O isolamento entre restaurantes
  vem de todo serviço filtrar pelo `restaurantId` do usuário logado e de uma sala de
  tempo real por restaurante; qualquer rota nova deve seguir isso. Única exceção: a equipe
  de cada restaurante, em `/platform/restaurants/:restaurantId/users` (listar, criar,
  ativar/desativar e editar nome, e-mail, papel e senha; `PlatformUsersController`, só
  `super_admin`; trocar papel ou senha encerra as sessões do usuário). Ali o restaurante vem da
  rota, validado por `PlatformService.assertManageable` (que recusa o restaurante interno),
  e reaproveita `UsersService`, com as mesmas regras (e-mail único, último gerente ativo,
  inclusive ao rebaixar). A edição é só do super admin; o gerente não edita perfis. O
  front reaproveita `TeamSection` (`basePath`) no botão "Equipe" de cada restaurante.
- Tela de login (`screens/LoginScreen.tsx`, desenho do Figma "Login"): no desktop (`lg`) são duas colunas, foto à
  esquerda (5/9) com degradê e a frase da marca, e o cartão do formulário à direita; no celular a foto fica no topo
  e o formulário embaixo, sem cartão. As fotos são `apps/web/src/images/login-hero*.<extensão>` (em WebP de ~1600 px, centenas de KB;
  não suba o original de câmera), carregadas por `import.meta.glob` e alternadas por `components/HeroSlideshow.tsx`
  (fusão a cada 6 s; com `prefers-reduced-motion` fica parada na primeira; sem arquivo o painel fica só no fundo escuro).
  Para trocar as fotos, basta trocar os arquivos dessa pasta. Os neutros quentes do Figma são tokens
  `canvas`, `surface`, `line`, `muted` e a sombra `raised` em `@theme`; só o login os usa, o resto do app segue em slate.
  O botão continua em pílula de 48 px (padrão do projeto) e a fonte é a do app.
- Recuperação de senha: `password_resets` (tabela nova, só expand) guarda só o hash SHA-256 do token, `expiresAt` (30 min,
  `RESET_TTL_MS`) e `usedAt`. `POST /auth/forgot-password` (`@Public`, sempre 204, exista o e-mail ou não) só cria o link
  e envia o e-mail se a conta e o restaurante estiverem ativos; cada pedido apaga os links anteriores do usuário, o envio
  não é aguardado e a taxa é limitada por IP+e-mail e por e-mail (o `LoginRateLimiter`, em memória). `POST /auth/reset-password`
  (`@Public`, 204) gasta o link (uso único, `updateMany ... usedAt: null`), troca a senha e apaga todas as sessões na mesma
  transação; link inexistente, usado, expirado ou de usuário inativo dá o mesmo 400. Não há login automático depois. O
  link é `WEB_ORIGIN/#/redefinir-senha?token=...`: o token fica no fragmento, que o navegador não envia ao servidor nem
  ao Referer. `mail/mail.service.ts` envia pela API HTTP do Resend (`RESEND_API_KEY`, `MAIL_FROM`; SMTP é bloqueado no Render
  grátis); sem chave não envia (fora de produção escreve o e-mail, com o link, no log; em produção só avisa). No front, as telas
  sem sessão são `#/esqueci-a-senha` e `#/redefinir-senha` (`navigation/auth-routes.ts`; `ForgotPasswordScreen`,
  `ResetPasswordScreen`), sobre o `components/AuthLayout.tsx` que o login também usa. Não há confirmação de que o e-mail é do
  usuário no cadastro (o gerente cadastra); o e-mail cadastrado errado recebe o link, então a conta só é tão segura quanto ele.
- Página 404 (`screens/NotFoundScreen.tsx`, desenho "v3 · 404" do Figma): `isKnownRoute` (`auth/permissions.ts`, com spec)
  diz se a URL existe: caminho `/` (ou `/index.html`) e hash vazio ou uma das telas (`#/atendente`, `#/cozinha`, `#/controle`,
  `#/plataforma`, com ou sem subrota). Caminho desconhecido (`/qualquer`) mostra a 404 sozinha, com ou sem sessão; hash
  desconhecido mostra a 404 dentro do menu lateral, só para quem está logado (anônimo cai no login). Rota nova precisa entrar em
  `SCREEN_ROOTS`. O servidor ainda devolve o JSON padrão do Nest para caminho desconhecido na primeira visita (sem service
  worker); só o front trata a 404.
- Uso offline: `remote-store` guarda o último cardápio, mesas e pedidos por
  usuário (limpo no logout) e a identidade da sessão fica em cache para o app
  abrir sem rede; o service worker (vite-plugin-pwa) cuida da casca do app e
  ignora `/api` e `/socket.io`. O indicador de conexão usa `navigator.onLine`
  além do socket.
- Proxy: o Vite mantém o `Host` original (`changeOrigin: false`) porque o
  `OriginGuard` o compara com o `Origin`. Atrás de um proxy reverso em produção,
  preserve o `Host` ou liste a origem em `WEB_ORIGIN`.
- Papéis: `waiter` (cria pedidos), `cook` (avança pedidos) e `manager` (tudo,
  inclusive cardápio, mesas e equipe). Permissões de rota ficam nos
  controllers e as de tela em `apps/web/src/auth/permissions.ts`; o servidor é
  quem decide, a UI só esconde. O socket autentica pelo cookie no handshake.
- Todo serviço recebe o `restaurantId` do usuário logado; o restaurante padrão
  e o primeiro gerente (`SEED_MANAGER_*` no `.env`) são criados por
  `bootstrap.service.ts`.
- Telas: `#/atendente`, `#/cozinha` e `#/controle`. O controle tem sete seções
  (itens do menu lateral): `#/controle/painel` (padrão), `#/controle/financeiro`, `#/controle/cardapio`, `#/controle/adicionais`, `#/controle/mesas`,
  `#/controle/equipe` e `#/controle/historico`. Só mesas e cardápio têm rascunho, cada um o seu
  (`TablesScreen` e `MenuScreen`, com `DraftBar`/`DraftFeedback` em `control/DraftControls.tsx`, salvos
  separadamente); enquanto houver alteração não salva, `navigation/unsaved-changes.ts` impede qualquer
  troca de URL.
  Layout: menu lateral global (`components/AppSidebar.tsx`): logo, navegação por grupo e cartão do usuário
  com sair; a partir de `lg` é fixo, com `w-64` (o grid de `App.tsx` usa `16rem` e as barras fixas de baixo
  usam `lg:left-64`: mudar a largura exige mudar os três), e no mobile vira uma barra no topo com um botão que
  abre o menu por cima da tela, sem empurrar o conteúdo. O menu vem de `navigation/nav-items.ts` (`NAV_ITEMS`,
  `navSectionsFor(role)`, fonte única de itens, grupos e permissões); tela nova entra ali. Não há mais `SubNav`,
  `SectionLayout` nem `AttendantTabs`. O conteúdo ocupa a largura toda (fundo `bg-slate-100`; cartões com a
  utility `card-surface` de `index.css`, que reúne raio, borda e sombra: reutilize em vez de repetir classes;
  item ativo do menu em `brand-100`).
- Painel central e Financeiro (gerente, `#/controle/painel` e `#/controle/financeiro`): o Painel usa dados
  reais, calculados no cliente sobre o `orders-store`, o cardápio e as mesas abertas, em funções puras
  (`dashboard/metrics.ts`). O faturamento conta só pedidos entregues e o instante é o de criação (o pedido
  não guarda a hora da entrega); pedido sem preço completo conta como pedido mas não soma. O mês é
  comparado com os mesmos dias corridos do mês anterior. Clientes atendidos = nomes distintos de comanda e
  balcão no dia. Se o volume crescer, o próximo passo é agregar no servidor (`GET /orders` devolve tudo). O
  Financeiro é todo real (não há mais dado de exemplo nem selo de origem nos cartões). Real: receita bruta, formas de pagamento, despesas, lucro, despesas por
  categoria, contas a pagar e o relatório do período, todos de `GET /finance/summary`
  (`finance/finance.service.ts`, só gerente e módulo ligado), que soma `payments` e as despesas pagas
  (`expenses.paidAt`) do mês até agora e compara com os mesmos dias do mês anterior. Receita líquida = receita
  bruta menos as taxas das formas de pagamento; lucro estimado = receita líquida menos despesas pagas (pode ser
  negativo; taxas de plataformas de delivery não são modeladas); contas a pagar
  = tudo o que está sem `paidAt`, de qualquer mês, com as vencidas à parte. `percentChange` usa a base em
  módulo, para o lucro sair do prejuízo contar como melhora. As séries dos gráficos (`monthly`: 6 meses; `daily`: 14 dias) também vêm do
  resumo: o servidor agrupa pagamentos (`createdAt`) e despesas pagas (`paidAt`) por mês e por dia em SQL no fuso do
  restaurante (`AT TIME ZONE`), e preenche com zero o que não teve movimento (`finance/series.ts`). Fluxo de
  caixa = pagamentos recebidos menos despesas pagas. Com o módulo ligado, o gráfico "Faturamento e despesas" do
  Painel usa a mesma série (pagamentos recebidos), enquanto o "Faturamento do mês" do Painel segue contando
  pedidos entregues: definições diferentes, e o gráfico diz qual usa. O histórico de transações vem de `GET /finance/transactions` (`FINANCE_TRANSACTIONS_LIMIT` = 30): une
  pagamentos recebidos (entrada, com mesa, nome da comanda e forma) e despesas pagas (saída, com categoria e sem
  forma, porque o sistema não registra como a despesa foi paga), da mais recente para a mais antiga; contas em
  aberto não entram. A hora aparece no relógio do restaurante (`momentLabel`). `finance/use-live-resource.ts`
  é o hook único das rotas do Financeiro (recarrega a cada `tableSessionsChanged` e `expensesChanged`).
  Taxas de pagamento: `payment_fee_rates` (tabela nova, só expand; uma taxa por restaurante e forma, em pontos-base,
  100 = 1%, teto `MAX_FEE_BPS` = 30%; sem linha vale zero) e `payments.feeBps` (opcional, sem backfill). Ao gravar
  o pagamento, o servidor congela a taxa vigente da forma em `feeBps` (`TableSessionsService.paymentRows`), então
  mudar a taxa só vale dali em diante e não reescreve o passado; pagamentos antigos, sem `feeBps`, contam zero.
  `GET/PUT /finance/fees` (gerente, módulo ligado; `PaymentFeesCard` no Financeiro). O campo de taxa tem máscara (`maskPercentInput`: só dígitos e vírgula, 2 casas, teto de 30%) e as
  edições ficam num rascunho local só dos campos tocados: com alteração, o campo é marcado "Alterada", a `DraftBar`
  pede para salvar ou descartar e `setUnsavedChanges` bloqueia a troca de tela. O resumo traz `fees`,
  `netRevenue` e `feesByMethod`, somando `ROUND(amountCents * feeBps / 10000)` por pagamento em SQL, a mesma
  conta de `paymentFeeCents` (shared). Não há taxa por delivery nem antecipação de recebíveis. Os meses são cortados no fuso do restaurante (`restaurants.timezone`, default
  `America/Sao_Paulo`, só expand; `common/zoned-time.ts`), nunca no do navegador. Não há canal de delivery nem
  venda a prazo, então o sistema não tem taxa de plataforma nem contas a receber. Gráficos são
  SVG/Tailwind próprios (`components/charts/`: barras, linhas, rosca, barras horizontais), sem biblioteca,
  com tabela `sr-only` para leitor de tela; `MetricCard`/`Change` e `ChartCard` padronizam cartões e
  variação (ícone e sinal além da cor). Fonte do desenho: frame "Gestão · Painel" do Figma.
- Módulos opcionais por restaurante: o Financeiro liga e desliga por restaurante, só pelo super admin
  (`PATCH /platform/restaurants/:id` com `financeEnabled`; `Switch` "Módulo Financeiro" em
  `screens/platform/RestaurantRow.tsx`). Banco: `restaurants.financeEnabled` (`Boolean`, default false;
  restaurantes antigos nascem desligados, sem backfill). O gerente lê os módulos em
  `GET /restaurant/settings` (`restaurantSettingsViewSchema`: `tablesCount` + `modules`, ausente vale
  desligado) e o servidor republica a mesma forma em `REALTIME_EVENTS.settingsChanged`, então a aba some ou
  aparece sem recarregar. O gerente não altera módulos: `PUT /restaurant/settings` continua só com mesas.
  No front, `useModules()` (`restaurant-store`) alimenta `navSectionsFor(role, modules)` e
  `isControlSectionEnabled` (`navigation/control-sections.ts`, fonte única de qual seção depende de qual
  módulo); `#/controle/financeiro` com o módulo desligado volta ao painel, mas só depois de as configurações
  carregarem. O que o módulo desligado não muda: o pagamento ao fechar a mesa (planejado) vale para todos.
  Módulo Performance (aba da equipe): mesma mecânica, flag própria `restaurants.performanceEnabled` (default false; restaurantes
  antigos nascem desligados, sem backfill), `PATCH /platform/restaurants/:id` com `performanceEnabled`, `modules.performance`
  em `/restaurant/settings` e no tempo real, e `Switch` "Módulo Performance" em `RestaurantRow`. Só o super admin liga. A aba some
  do `TeamScreen` e `#/controle/equipe/performance` volta para `#/controle/equipe` (`isTeamTabEnabled`, depois de as
  configurações carregarem). Diferente do Financeiro, não há rota própria para proteger com `@RequiresModule`: o ranking é calculado
  no cliente com `/orders` e `/users`, que o gerente já lê, então o módulo é um interruptor de tela, não de dado. Se a performance
  passar a ser calculada no servidor, a rota nova deve levar `@RequiresModule('performance')`.
  Rotas do Financeiro no servidor levam `@RequiresModule('finance')` (`auth/module.guard.ts`, guard global depois
  do `AuthGuard`; 403 com o módulo desligado; o guard não consulta o banco: lê `request.modules`, que o `AuthGuard` preenche com
  as flags que a própria consulta da sessão já traz, via `SessionService.find`, e sem elas falha fechado), porque esconder a aba é só interface: rota nova do Financeiro deve repetir isso. Com o módulo desligado, o gráfico "Faturamento
  e despesas" do Painel vira só "Faturamento" (dado real, 6 meses).
- Latência com o banco distante (Render grátis em Oregon, Neon em São Paulo): cada consulta em sequência custa mais de uma ida e
  volta, então o que pesa nas rotas é o número de consultas em série, não o cálculo. O `include` aninhado do Prisma vira uma
  consulta por nível (a sessão, com usuário e restaurante, são 3): por isso a sessão traz os módulos na mesma leitura e o resumo e as
  transações juntam as consultas independentes numa só rodada (`Promise.all`); rota nova deve seguir isso e evitar `await` em
  sequência quando uma consulta não depende da outra. No front, `finance/use-live-resource.ts` guarda em memória a última resposta
  de cada rota (`finance/last-seen.ts`, esquecida quando o usuário entra ou sai) e a mostra na hora ao voltar à aba, atualizando em
  segundo plano. Medido com 180 ms de ida e volta simulados: resumo 1,60 s para 1,21 s. O que resta é a consulta da sessão (3 SQL,
  ~0,4 s) em toda requisição.
- Caixa (módulo Financeiro, só gerente, cartão "Fechamento de caixa" no Financeiro): `cash_sessions` (turno; um
  aberto por restaurante, garantido por `openKey` único, igual ao `restaurantId` enquanto aberto e nulo ao fechar) e
  `cash_movements` (sangria tira dinheiro da gaveta, suprimento coloca; motivo opcional de até 80 caracteres),
  tabelas novas, só expand. Fundo de caixa (o valor esperado na gaveta, `expectedCents`) = abertura + pagamentos em dinheiro (`payments.method = cash`)
  recebidos desde a abertura + suprimentos − sangrias (`expectedCashCents`, shared), sempre calculado pelo
  servidor. Ao fechar, o servidor guarda a fotografia dos totais, o esperado e o contado (`cashSalesCents`,
  `suppliesCents`, `withdrawalsCents`, `expectedCents`, `countedCents`), então o histórico não muda se os
  pagamentos mudarem depois; diferença = contado − esperado (negativa é falta). `/finance/cash` (`GET` estado com o
  aberto e os últimos 5 fechados; `POST open`, `movements` e `close`; 409 sem caixa aberto, com caixa já aberto e em
  fechamento repetido) leva `@Roles('manager')` e `@RequiresModule('finance')`, com `REALTIME_EVENTS.cashChanged`.
  Fechar não tem desfazer. Sangria maior que o dinheiro esperado não é bloqueada: a diferença aparece no fechamento.
  Valores em reais nos campos usam a máscara `maskMoneyInput` (`lib/price.ts`).
- Despesas e contas (módulo Financeiro, só gerente, `#/controle/despesas`): `expenses` (tabela nova, só
  expand) guarda descrição, `category` (`ExpenseCategory`: supplies, payroll, rent_utilities, marketing,
  other, com rótulos em `EXPENSE_CATEGORY_LABEL`), `amountCents`, `dueDate` (`@db.Date`: data de calendário,
  trafega como "AAAA-MM-DD", sem fuso), `paidAt` (nulo = em aberto), `recurring` e `recurrenceSourceId`
  (único, sem FK). Despesa e conta a pagar são a mesma coisa: paga ou não. `Expense.status` (`open`,
  `overdue`, `paid`) é calculado pelo servidor com "hoje" no fuso do restaurante (`expenseStatus`, shared;
  vencer hoje ainda é "a pagar"). `/expenses` leva `@Roles('manager')` e `@RequiresModule('finance')`:
  listar, criar, editar, `POST :id/pay` (idempotente), `POST :id/unpay` (409 se a conta do mês seguinte já
  foi gerada) e apagar, com `REALTIME_EVENTS.expensesChanged`. Recorrência mensal: ao pagar uma conta
  recorrente, nasce na mesma transação a do mês seguinte (`nextMonthDate`: dia 31 cai no último dia do mês
  curto; o dia não volta ao 31 depois, é uma limitação aceita), e o `recurrenceSourceId` único impede duas.
  Editar vale só para a conta editada; para encerrar a série, edite a conta em aberto e desligue "repete".
  O mês de uma despesa é o do pagamento (regime de caixa), o mesmo critério da receita, que conta por
  pagamento recebido. `GET /expenses` devolve tudo (filtro no cliente, `expenses/expense-filter.ts`).
- Categorias do cardápio: no atendente e no controle, os pratos ficam recolhidos por
  categoria (`components/CategoryAccordion.tsx`, fechado por padrão, com badge opcional
  de contagem). Reutilize o componente em novas listas por categoria.
- Tamanhos de prato: `menu_items.sizes` (`String[]`, default vazio) lista os tamanhos de
  um prato; vazio = sem variação (pratos antigos, sem backfill). `order_items.size` é opcional e é gravado pelo servidor:
  prato com tamanhos exige um tamanho válido (comparado sem caixa/acento, grafia do
  cardápio), prato sem tamanhos recusa. O pedido tem uma linha por prato e tamanho
  (`orders/order-lines.ts` no front); as telas exibem `orderItemLabel` (shared), ex.:
  "Batata frita (Grande)". No Controle os tamanhos são digitados separados por vírgula.
- Preço do prato: em centavos (inteiro, teto `MAX_PRICE_CENTS`). Sem tamanhos vale
  `menu_items.priceCents` (`Int?`); com tamanhos, `menu_items.sizePrices` (`Int[]`, default
  vazio) traz um preço por tamanho, na mesma ordem de `sizes`. Salvar prato (POST/PUT) exige
  preço (`createMenuItemInputSchema`); a leitura (`menuItemSchema`) tolera pratos antigos sem
  preço (nulo/vazio, sem backfill), que a UI mostra como "Sem preço" e continuam pedidos. O
  servidor grava só o preço que vale (o outro vai nulo/vazio). `order_items.unitPriceCents`
  (`Int?`) guarda o preço da época, resolvido pelo servidor com `menuItemPriceCents` (shared);
  o que o cliente enviar é ignorado. `orderTotalCents` (shared) soma o pedido e devolve nulo se
  algum item não tem preço; `formatPriceCents` formata em real. O atendente vê o preço por
  linha e o total no rodapé; pedidos enviados e histórico mostram o total quando completo.
  Entrada do preço no Controle: `lib/price.ts` (`parsePriceToCents`, `centsToInput`).
- Ingredientes do prato: `menu_items.ingredients` (`String[]`, default vazio) é uma lista de
  nomes, só informativa (sem estoque nem quantidades). Salvar prato (POST/PUT) exige ao menos
  um (`createMenuItemInputSchema`: até 30, 40 caracteres cada, sem repetidos ignorando
  caixa/acento); a leitura (`menuItemSchema`) tolera pratos antigos sem ingredientes (lista
  vazia, sem backfill), que o Controle marca como "Sem ingredientes". `order_items.ingredients`
  guarda os ingredientes da época, copiados do cardápio pelo servidor (o que o cliente enviar é
  ignorado); a cozinha os mostra em cada item do card só quando o cozinheiro aperta "Ver ingredientes" (itens com alteração não repetem a lista: mostram só as adições e remoções) (botão pequeno por card, no rodapé entre o status e a ação; fechado por padrão). No Controle, o cadastro
  (`DishForm`) é uma lista com nome e quantidade de cada ingrediente (veja a quantidade abaixo); não há botão de adicionar: sempre sobra um campo livre no fim, aberto ao preencher o último (`ingredient-rows.ts`, `withFreeRow`). Nome e controles de quantidade ficam na mesma linha, inclusive no mobile.
- Quantidade do ingrediente: `menu_items.ingredientQuantities` (`Int[]`, default vazio) acompanha
  `ingredients` na mesma ordem, como `sizePrices`; ausente vale 1 (pratos e pedidos antigos, sem
  backfill). Salvar prato aceita `ingredientQuantities` (1 a `MAX_INGREDIENT_QUANTITY` = 20, vazio ou
  do tamanho de `ingredients`); o servidor grava sempre a lista completa e copia para
  `order_items.ingredientQuantities` (snapshot). `dishIngredients` e `ingredientLabel` (shared) são a
  fonte do "2x Queijo". Remoção parcial: `removedIngredients` repete o nome para tirar mais de uma
  unidade (2x Queijo = ["Queijo", "Queijo"]), sem coluna nova; o servidor recusa tirar mais do que o
  prato leva (`resolveRemovedIngredients`). `orderItemRemovals` agrupa ("2x Queijo") e
  `orderItemKeptIngredients` devolve o que sobra com a quantidade. Remover ingrediente continua sem
  mudar o preço. Na aba "Tirar ingredientes" o atendente reduz cada ingrediente de N até 0.
- Adicionais e remoção de ingredientes: o catálogo de adicionais é do restaurante (`addons`:
  nome único ignorando caixa/acento, `priceCents`) e vale para qualquer prato, a menos que o gerente
  libere só alguns: `addons.menuItemIds` (`String[]`, default vazio) lista os pratos em que o adicional
  pode entrar, e vazio = todos (adicionais antigos, sem backfill). A regra única é `addonAppliesToDish`
  (shared), usada pelo servidor (`resolveAddons` recusa com 400) e pelo atendente (só mostra os
  adicionais do prato). A API valida que os pratos são do restaurante; remover um prato o tira das
  listas (`MenuService.remove`) e, se a lista esvaziar, o adicional volta a valer para todos. No
  Controle o formulário do adicional tem "Todos os pratos" ou "Escolher pratos" (lista por categoria,
  `CategoryAccordion defaultOpen`); escolher pratos sem marcar nenhum é recusado na tela, para vazio
  nunca virar "todos" por engano.
  `/addons`: leitura
  para todos os papéis, escrita só do gerente, com evento `REALTIME_EVENTS.addonsChanged`; no
  Controle é a seção `#/controle/adicionais` (`AddonsSection`, salva na hora, sem rascunho) e o
  catálogo fica em cache local (`restaurant/addons-store.ts`) para o atendente usar offline.
  No pedido, cada item pode levar `addons` (`{ addonId, quantity }`, até `MAX_ADDON_QUANTITY` por
  adicional) e `removedIngredients` (só ingredientes do próprio prato); ambos opcionais. O servidor
  resolve nome e preço pelo catálogo e valida tudo (`orders/order-customization.ts`); o que o
  cliente enviar de nome/preço é ignorado. Persistência: `order_item_addons` (nome e preço da época,
  `addonId` sem FK, para o adicional poder ser removido sem afetar pedidos) e
  `order_items.removedIngredients`; pedidos antigos ficam sem ambos (sem backfill). A
  personalização é por unidade: o pedido do atendente é uma lista de `CustomUnit`
  (`orders/custom-units.ts`), uma por unidade; `+`/`−` do prato criam/removem unidades e a
  quantidade é quantas existem. Cada unidade tem seu `CustomizePanel` (controlado, edita na
  hora, sem botão de confirmar): o que está no painel já vai no envio. O servidor junta as
  idênticas numa linha só, com a quantidade somada.
  Preço da unidade = prato + adicionais (`orderItemUnitCents`, shared), usado por `orderTotalCents`,
  pelo consumo ao fechar e pelas telas; remover ingrediente não muda o preço. Texto da
  personalização vem de `orderItemExtras`/`orderItemDescription` (shared). Na cozinha, o item
  alterado ganha faixa lateral e fundo, o card ganha o selo "Com alterações", e as adições
  (`orderItemAdditions`, verde, ícone `+` e os nomes numa linha só, separados por vírgula, sem rótulo) e remoções (`orderItemRemovals`,
  vermelho, ícone `−` e só o nome do ingrediente; "Tirar" fica só para leitor de tela) aparecem em linhas grandes, com ícone além da cor; a linha de
  ingredientes mostra só os que ficam (`orderItemKeptIngredients`) e, com quantidade maior que 1,
  avisa que a alteração vale para cada unidade.
- Adicionais sem cobrança do prato: `menu_items.freeAddonQuantity` (`Int`, default 0 = todos cobrados;
  pratos antigos, sem backfill; `MAX_FREE_ADDON_QUANTITY` = 20) diz quantas unidades de adicional, de
  qualquer tipo, saem sem cobrança em cada unidade do prato. O servidor copia o valor para
  `order_items.freeAddonQuantity` (snapshot, como o preço; pedidos antigos têm 0). A conta é
  `addonsChargedCents` (shared, usada por `orderItemUnitCents`, pelo total, pelo consumo ao fechar e
  pelo atendente): as primeiras unidades grátis são as dos adicionais mais caros (a favor do cliente).
  A linha do consumo (`/bill`) separa itens com franquia diferente. Configurado no `DishForm` ("Adicionais
  sem cobrança (por unidade)"); o painel de personalização avisa o atendente. No `DishForm`, tamanhos e
  adicionais sem cobrança são opcionais por `Switch` (`components/Switch.tsx`): os campos só aparecem com o
  switch ligado (abrem com transição de altura em `components/Collapsible.tsx`, `inert` quando fechados), que já nasce ligado ao editar prato que usa a opção; desligado, vale sem tamanhos e 0 adicionais
  sem cobrança.
- Edição de prato: `PUT /menu/:id` (gerente) substitui nome, categoria, tamanhos, preços e ingredientes; pedidos
  já feitos guardam o nome da época. No Controle a edição entra no rascunho (`edited`,
  badge "Editado") e só vai ao servidor em "Salvar"; editar de volta aos valores originais
  descarta a edição, e remover o prato vence a edição. O formulário de novo prato e o de
  edição são o mesmo componente (`screens/control/DishForm.tsx`). Pratos "Novo" ainda
  não salvos não são editáveis: descarte e inclua de novo.
- Observação do pedido: `orders.notes` (`String?`, nulo = sem observação e pedidos antigos,
  sem backfill) leva um recado do atendente para a cozinha. O limite é
  `ORDER_NOTES_MAX_LENGTH` (200, em `packages/shared`), aplicado no schema Zod com `trim`; o
  servidor grava vazio como nulo. O campo fica na seção "3. Observações" do atendente, vai
  na fila offline junto com o pedido e aparece destacado no card da cozinha, em "Pedidos
  enviados" e no histórico do Controle. É por pedido, não por item.
- Histórico por período: o histórico do Controle abre no dia de hoje e filtra por intervalo
  (`De`/`Até`, inputs `date` nativos, inclusivo; data vazia deixa a ponta aberta, "Todo o
  período" limpa as duas) e separa os pedidos por dia, do mais recente ao mais antigo. O dia é
  o do fuso do navegador. O filtro é no cliente, sobre os pedidos que o `orders-store` já tem
  (`GET /orders` devolve todos); a lógica pura está em `orders/history-period.ts`. Além das datas, há faixa de horário (`Das`/`Até às`, inputs `time`, inclusiva, vale em todos os dias do período, hora local; início depois do fim atravessa a meia-noite, ex.: 22:00 às 02:00, por horário do dia, não por turno; `Limpar filtros` zera datas e horários). Se o volume
  crescer, o próximo passo é filtrar no servidor.
- Performance da equipe (gerente, `#/controle/equipe/performance`): a seção Equipe tem duas abas (`TeamScreen`: "Equipe",
  a lista de membros, e "Performance"; `teamTabFromHash`). O ranking é calculado no cliente, em funções puras
  (`team/performance.ts`), sobre os pedidos do `orders-store` e a equipe de `GET /users`, com o mesmo filtro de período
  e horário do histórico (`usePeriodFilter` + `PeriodFilter`, compartilhados com `HistoryScreen`; vale a hora de criação
  do pedido, no fuso do navegador). Atendentes: atendimentos (mesa por sessão, `Order.tableSessionId`, ou balcão por
  pedido; mesa antiga sem sessão conta uma vez por mesa e dia) e valor arrecadado (pedidos que a pessoa lançou e já foram
  entregues; sem preço completo não soma), ordenáveis por qualquer um dos dois. Cozinheiros: pratos e pedidos que a pessoa
  levou até "pronto" (`Order.advancedById`, só o último avanço; pedido em preparo não conta), ordenados por pratos. Entram
  os ativos (com zero) e os inativos só com movimento. Se o volume crescer, o próximo passo é agregar no servidor.
- Contador de prontos: o item "Pedidos enviados" do menu lateral (`OrdersBadges`) mostra um badge verde com os
  pedidos prontos que o usuário pode entregar; ao entregar, o pedido sai da contagem. A regra
  "quem pode entregar" fica em `orders/delivery-rule.ts` (`canDeliverOrder`,
  `countReadyToDeliver`), usada pelo botão de entregar e pelo contador: reutilize, não
  duplique. O badge âmbar de "aguardando envio" (fila offline) continua separado.
- Restaurante modelo (apresentações): `pnpm --filter @food-stack/api seed:demo` (`apps/api/src/seed/`) refaz o restaurante
  "Cantina Modelo" (id fixo `DEMO_RESTAURANT_ID`, com Financeiro e Performance ligados) com cardápio, adicionais, taxas, seis
  meses de mesas/pedidos/pagamentos, despesas, caixa, reservas e mesas abertas agora em todos os estágios da cozinha. Só toca nos
  dados desse id, recusa `NODE_ENV=production` e gera uma senha aleatória a cada execução, mostrada uma vez no terminal (nunca
  gravada nem versionada; os e-mails são `*@modelo.foodstack.test`). Os dados nascem de `buildDemoDataset` (pura, com spec das
  invariantes: pagamento = consumo, taxa congelada, nada no futuro) e são relativos a "agora"; rodar de novo renova as datas. As
  despesas são proporcionais ao faturamento de cada mês, então o lucro fica plausível.
- Deploy: Google Cloud (Cloud Run + Cloud SQL PostgreSQL, região `southamerica-east1`).
  Uma imagem (`Dockerfile`, alvo `runtime`) serve a API e o front na mesma origem
  (`WEB_DIST_DIR`); o alvo `migrate` roda `prisma migrate deploy` como Cloud Run Job
  antes de cada release. Atrás do proxy, `TRUST_PROXY=1` (IP real no limite de login) e
  `WEB_ORIGIN` com a URL pública. Mantenha `--max-instances=1`: Socket.IO e o limitador de
  login estão em memória (escalar exige adaptador Redis e limitador compartilhado). Passo a
  passo em `docs/deploy-gcp.md`. Alternativa grátis e sem cartão: Render (plano Free,
  `render.yaml` e estágio `render` do `Dockerfile`, que roda `prisma migrate deploy` no start
  por não haver Jobs) + Neon (PostgreSQL, conexão direta, sem pooler), em
  `docs/deploy-render.md`; hiberna após ~15 min ocioso.
