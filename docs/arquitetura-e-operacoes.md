# Monevo — Arquitetura e operações

Documento técnico do estado final: integração frontend ↔ backend PostgreSQL, modelo de ocorrências recorrentes, segurança local, migração, backup e testes.

## 1. Arquitetura atual

```
frontend (React + Vite)
   │  apiClient (fetch, timeout, AbortSignal)
   ▼
backend (Node + Express)
   │  Prisma 7 + @prisma/adapter-pg
   ▼
PostgreSQL
```

- O PostgreSQL é a **fonte autoritativa** de todos os dados financeiros.
- O `localStorage` guarda apenas: preferências de interface (`monevo_settings`, `monevo_hide_values`), cache de cotações/CDI, status da migração e a **cópia legada** dos dados financeiros usada na migração.
- Aplicação pessoal, uso local, sem autenticação multiusuário.

## 2. Comunicação frontend ↔ backend

`frontend/src/services/api/apiClient.js`:

- base em `VITE_API_URL` (padrão `http://localhost:3001/api`);
- timeout de 30 s (120 s em operações administrativas);
- combina timeout com o `AbortSignal` do chamador;
- cancelamento é propagado como `AbortError` (ignorado pelas telas);
- erros viram `ApiError` com `status`, `details`, `field` e `code`;
- entende os formatos `{ error }` e `{ message }` do backend;
- operações administrativas enviam `X-Monevo-Admin: true`.

Datas trafegam como `YYYY-MM-DD` (colunas `DATE`); valores monetários como `Number` derivado de `Decimal`.

## 3. Serviços do frontend

| Arquivo | Papel |
|---|---|
| `services/dataService.js` | Fachada assíncrona da API (CRUD por entidade, recorrências, cálculos). |
| `services/calculations.js` | Cálculos puros do dashboard/orçamentos/metas, agregados em centavos. |
| `services/recurringOccurrences.js` | Regras puras de recorrência e ocorrências (datas, normalização, períodos). |
| `services/backupService.js` | Migração do `localStorage`, backup, importação/restauração e reset. |
| `services/preferences.js` | Leitura/gravação das preferências locais. |
| `services/transactionFilters.js` | Filtros, ordenação e resumos de movimentações. |
| `services/marketData.js` | Cotações e CDI externos (cache local permitido). |
| `hooks/useAsyncData.js` | Carga assíncrona com `AbortController` e descarte de respostas obsoletas. |

## 4. Backend

Camadas: `routes → controllers (Zod) → services (Prisma) → PostgreSQL`.

| Recurso | Rotas |
|---|---|
| Categorias | `/api/categories` (+ `POST /:id/reassign`) |
| Movimentações | `/api/transactions` |
| Contas recorrentes | `/api/recurring-bills` (+ pagamento e valor de ocorrência) |
| Orçamentos | `/api/budgets` (+ `/month/:monthYear`) |
| Metas | `/api/goals` |
| Investimentos | `/api/investments` |
| Manutenção | `/api/maintenance/export`, `/import`, `/reset` |
| Saúde | `/api/health` |

### Segurança local

- `server.js` escuta em `HOST` (padrão `127.0.0.1`).
- CORS permite `localhost`/`127.0.0.1` (qualquer porta) e origens de `CORS_ORIGINS`; origens externas não recebem cabeçalhos CORS.
- Corpo JSON: 1 MB no geral, 10 MB em `/api/maintenance`.
- Rate limit em memória: 300 req/min na API, 20 req/min em manutenção.
- `X-Powered-By` desabilitado; `nosniff`, `DENY` e `no-store`.
- JSON malformado/payload grande retorna JSON, sem stack trace.
- Rotas administrativas exigem `X-Monevo-Admin: true` **e** origem loopback (salvo `MAINTENANCE_ALLOW_REMOTE=true`).
- Recurring payment/amount, exclusão de movimentação vinculada, reatribuição de categorias e importação usam transações; operações read-modify-write usam `Serializable` com retry.

## 5. Modelo de dados

Entidades: `Category`, `Transaction`, `RecurringBill`, `RecurringBillOccurrence`, `Budget`, `Goal`, `Investment`.

- `RecurringBillOccurrence` é a fonte de verdade das ocorrências: conta, data de referência, valor individual, estado/data de pagamento e transação associada. Unique por `(recurringBillId, dueDate)` e `transactionId` único.
- As colunas `paidOccurrences`/`occurrenceAmounts` de `RecurringBill` permanecem apenas como legado congelado (backfill já executado); a API devolve campos derivados da tabela para compatibilidade.
- FKs de categoria/conta/investimento usam `ON DELETE SET NULL`; ocorrências usam `ON DELETE CASCADE` a partir da conta e `SET NULL` a partir da transação.
- Uniques: `Transaction(recurringBillId, recurringOccurrenceDate)`, `Budget(monthYear, categoryId)`, `RecurringBillOccurrence(recurringBillId, dueDate)`.
- CHECKs: valores positivos, `dueDay` 1–31, `endDate >= startDate`, formato de `monthYear`, par conta/data de ocorrência consistente.
- Migrations: `init`, `add_categories_and_recurring_bills`, `add_budgets_goals_investments`, `audit_unique_constraints`, `recurring_occurrences_and_constraints`.

## 6. Fluxo de migração (localStorage → PostgreSQL)

1. Configurações → "Migração dos dados do navegador" lê as seis chaves `monevo_*`.
2. `buildMigrationPayload` valida estrutura, valores, datas, IDs duplicados e normaliza contas recorrentes legadas.
3. Erros bloqueiam o envio e são exibidos por entidade/registro.
4. `POST /api/maintenance/import` em modo `merge`, dentro de `prisma.$transaction`.
5. O servidor preserva IDs, resolve referências por ID ou chave natural, remapeia relacionamentos, converte `paidOccurrences`/`occurrenceAmounts` em `RecurringBillOccurrence` e anula referências inexistentes com aviso.
6. O frontend relê o snapshot do servidor e reconcilia por ID/chave natural.
7. A cópia local **não é apagada**; a remoção é uma ação explícita posterior.
8. Repetir a migração é idempotente.

Se a reconciliação falhar após importação bem-sucedida, o status é gravado com `reconciliationError` e o usuário é informado de que repetir é seguro.

## 7. Backup, restauração e reset

- **Exportar:** `GET /api/maintenance/export` (inclui ocorrências) + preferências locais.
- **Importar (merge):** mescla sem sobrescrever valores existentes; preferências locais só são aplicadas após sucesso.
- **Restaurar (replace):** exige digitar `SUBSTITUIR`, permite baixar o backup atual antes e substitui tudo em uma transação.
- **Reset:** confirmação na UI + `{ confirmation: 'APAGAR' }` no backend; apaga tudo em uma transação. A cópia legada do navegador é preservada.

Backups vazios não podem ser usados em modo `replace`.

## 8. Endpoints administrativos

| Método | Rota | Proteção |
|---|---|---|
| GET | `/api/maintenance/export` | header administrativo + loopback + rate limit |
| POST | `/api/maintenance/import` | idem; `replace` exige `confirmation: "SUBSTITUIR"` |
| POST | `/api/maintenance/reset` | idem; exige `confirmation: "APAGAR"` |

## 9. Riscos de segurança ainda existentes

- **Sem autenticação/autorização.** Para produção seriam necessários login, sessão/JWT, ownership por usuário, autorização por recurso, CSRF, HTTPS e rate limit por identidade.
- **A restrição de loopback assume acesso direto à API.** Se um proxy reverso local (nginx/Caddy) for colocado na frente, todas as requisições chegam como `127.0.0.1` e o header administrativo (constante do frontend) deixa de ser uma barreira. Não exponha a API por proxy sem autenticação real.
- CORS local libera qualquer porta de `localhost` (adequado ao desenvolvimento).
- Rate limit em memória não é compartilhado entre processos.
- Se `HOST=0.0.0.0` for usado, a API fica exposta na rede (operações administrativas continuam restritas a loopback, salvo override).
- Dependências restantes do backend com advisories são de CLI/dev (Prisma CLI, nodemon); o frontend está sem vulnerabilidades no `npm audit`.

## 10. Limitações conhecidas

- Update no frontend faz GET + PUT; em duas abas simultâneas vale a última escrita.
- Não há paginação nas listagens.
- O estado de filtros/mês das páginas é perdido ao navegar entre páginas.
- Preferências locais se limitam ao limite mensal padrão e à ocultação de valores; não há tema claro nem conversão de moeda.
- `Investment.amount` é a posição inicial persistida; aportes vinculados são somados para exibição.
- A FK de `Transaction.recurringBillId` usa `SET NULL`, enquanto a CHECK exige o par conta/data consistente: exclusões de contas recorrentes devem passar pelo serviço (`deleteRecurringBill` limpa os dois campos). Exclusões diretas no banco podem violar a CHECK.
- Migrations com índices/CHECKs únicos foram aplicadas após verificação de ausência de duplicatas; em outro ambiente, faça backup e saneie os dados antes de `migrate deploy`.
- O adaptador `@prisma/adapter-pg` emite um aviso de depreciação do `pg` sob concorrência; é interno da dependência e não afeta os resultados.

## 11. Como rodar localmente (Windows)

Requisitos: Node.js, npm, PostgreSQL e as dependências instaladas.

```powershell
# na raiz do projeto
npm run install:all

# configure backend/.env com DATABASE_URL
# (e opcionalmente frontend/.env com VITE_API_URL)

npm run db:migrate
npm run dev
```

`npm run dev` inicia backend e frontend, mostra os endereços e encerra ambos com Ctrl+C. O backend valida a conexão com o PostgreSQL e avisa se o banco estiver indisponível.

Alternativa manual:

```powershell
cd backend; npm run dev
cd frontend; npm run dev
```

## 12. Como testar

```powershell
# frontend
cd frontend
npm test
npm run lint
npm run build

# smoke opcional com a API rodando (cria e remove registros descartáveis)
node tests/integration/backend-smoke.mjs

# backend (requer PostgreSQL configurado)
cd backend
npm test
```

Os testes do backend rodam contra o banco de `backend/.env`, criam apenas registros descartáveis e os removem ao final. Os testes de `replace`/`reset` executam dentro de transações sempre revertidas, sem alterar dados persistidos.
