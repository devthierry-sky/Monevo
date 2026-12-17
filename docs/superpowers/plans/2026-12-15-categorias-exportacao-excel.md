# Categorias personalizáveis e exportação Excel — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remover o seeding de categorias, entregar CRUD completo com exclusão livre (reatribuição opcional, referências anuladas sem destino), fazer pagamentos de contas recorrentes gerarem despesas vinculadas e idempotentes com valores fixos ou variáveis por ocorrência, e exportar receitas/despesas do mês em um `.xlsx` real de uma aba com dois gráficos nativos editáveis. O perfil atual deve terminar sem nenhuma categoria e sem recriação automática.

**Architecture:** As regras de dados ficam em `dataService.js` (categorias, exclusão/reatribuição, ocorrências pagas e valores por ocorrência). A geração do Excel fica isolada em `services/excelExport.js`, que monta os dados em centavos e escreve OOXML diretamente, usando `fflate` apenas para zipar. A UI de exportação é um modal em Movimentações; a UI de exclusão de categoria é um modal com destino opcional em Categorias; a edição de valor por ocorrência fica em Contas recorrentes.

**Tech Stack:** React 19 + JavaScript + Vite 8 + oxlint; `node:test` para serviços; OOXML/SpreadsheetML + `fflate`; browser tool para fluxos de UI; openpyxl apenas como validador externo.

**Spec:** `docs/superpowers/specs/2026-12-15-categorias-exportacao-excel-design.md`

## Global Constraints

- Frontend apenas. Não alterar backend, Prisma, PostgreSQL, autenticação, API ou banco.
- **Não commitar nem fazer push em nenhum passo.** Onde um plano normalmente teria commit, pare na verificação.
- Nova dependência de runtime permitida: somente `fflate`. Nada de ExcelJS, SheetJS, SpreadJS ou biblioteca de charts.
- React 19, JavaScript, Vite 8, oxlint. Sem TypeScript. Testes de serviço usam `node:test` embutido; nenhum Vitest/Playwright/RTL será adicionado.
- Dinheiro sempre em centavos inteiros (`Math.round(Number(valor) * 100)`); nunca somar valores já formatados.
- Datas de lançamento em `YYYY-MM-DD`; período em `YYYY-MM`.
- Aba única `Relatório Financeiro`; arquivo `Monevo_Relatorio_Financeiro_YYYY-MM.xlsx`.
- Gráficos são partes nativas OOXML (`xl/charts/chartN.xml` + drawing), nunca imagens.
- Investimentos ficam fora de indicadores, tabela, gráficos e resumo.
- Nenhum `localStorage.clear()`, nenhum dado de demonstração, nenhuma exclusão automática de dados existentes.
- Categorias já armazenadas (inclusive `cat-1`…`cat-17`) são preservadas até serem editadas/excluídas; nenhuma é protegida. Ao final, o perfil atual deve ficar com `monevo_categories = []` e continuar vazio após reload.
- Excluir categoria nunca apaga transações, orçamentos, metas ou contas recorrentes. Com destino, os vínculos são reatribuídos (orçamentos do mesmo mês somados); sem destino, `categoryId` vira `null` nesses registros. A exclusão nunca é bloqueada por vínculos.
- Contas recorrentes existentes sem `amountMode` são tratadas como `fixed`. Cada ocorrência resolve o valor por `occurrenceAmounts[data] ?? amount`. Editar ocorrência paga atualiza a transação vinculada, nunca duplica; desmarcar preserva o valor da ocorrência; o histórico pago prevalece sobre mudanças posteriores do valor padrão.
- Paleta: `#0d1117`, `#161b22`, `#30363d`, `#1F6FEB`, `#3fb950`, `#f85149`, `#8B949E`. Fonte Calibri no Excel.
- Textos em português com acentos preservados; validação acessível (`role`, `aria-*`, foco, teclado).
- Não corrigir problemas preexistentes não relacionados. Registrar no relatório final se algum afetar o escopo.

## Review Focus

1. **Categoria com contas recorrentes já pagas:** excluir a categoria deve reatribuir também as despesas geradas e a própria conta quando houver destino; sem destino, anula `categoryId` sem apagar nenhum registro. Teste nas Tasks 2 e 9.
2. **Movimentação manual parecida com uma ocorrência:** marcar/desmarcar/excluir pagamento só pode tocar registros com `recurringBillId` + `recurringOccurrenceDate` exatos. Teste em Task 3.
3. **Despesa automática editada ou excluída direto:** alterar data/categoria/valor não pode quebrar o vínculo; excluir em Movimentações deve desmarcar a ocorrência, não deixar pagamento sem despesa. Teste em Task 3 e Task 10.
4. **Precisão e órfãos na exportação:** valores como `0,1 + 0,2`, categoria inexistente e investimentos no mesmo mês não podem distorcer totais nem criar fatias. Teste em Task 5.
5. **Texto e mês sem despesas no OOXML:** acentos e `& < >` precisam ser escapados; mês só com receitas deve gerar gráfico de barras sem pizza, com mensagem. Teste em Tasks 6 e 7.
6. **Valores variáveis e histórico:** editar o valor de uma ocorrência não pode afetar outras ocorrências nem pagamentos passados; editar ocorrência paga atualiza a despesa vinculada sem duplicar; desmarcar/remarcar preserva o valor; conta fixa recusa edição por ocorrência. Teste em Task 10.

## Emenda 2026-12-16

- **Escopo novo:** exclusão livre de categorias (destino opcional; sem destino, `categoryId` anulado); limpeza total das categorias do perfil atual; contas recorrentes com valor fixo ou variável por ocorrência.
- **Ordem de execução:** Task 9 (exclusão livre + limpeza) é executada antes da Task 6 por prioridade direta do usuário; não há sobreposição de arquivos com Tasks 6–8 (exceto `dataService.js`, que a Task 6 não toca). Depois: Task 6 → Task 7 → Task 8 → Task 10 → Task 11 (regressão final, renumerada da antiga Task 9).
- **Textos históricos:** as Tasks 1–3 descrevem o comportamento original; onde a emenda muda o contrato, vale a Task 9 (`categories.delete` sem bloqueio; `reassignAndDelete` opcional) e a Task 10 (`amountMode`/`occurrenceAmounts`/`setOccurrenceAmount`). Os testes antigos nesses pontos são atualizados nessas tasks.
- **Ruling:** a limpeza do perfil atual é uma operação de dados no navegador (não um arquivo de código), executada pelo controller após a revisão da Task 9 e registrada no ledger; nenhuma chave além de referências de categoria é alterada.

---

### Task 1: Fim do seeding e regras de categoria no serviço

**Files:**
- Create: `frontend/tests/helpers/memoryStorage.js`
- Create: `frontend/tests/noSeeding.test.js`
- Create: `frontend/tests/categories.test.js`
- Modify: `frontend/src/services/dataService.js:27-57,251,283-308`
- Modify: `frontend/package.json` (script `test`)

**Interfaces:**
- Consumes: `getFromStorage`, `saveToStorage`, `generateId`, `STORAGE_KEYS` existentes.
- Produces (consumido pelas Tasks 2 e 4):
  - `dataService.categories.getAll() -> Category[]` (nunca semeia; ausência da chave vira `[]`)
  - `create({ name, type, icon }) -> Category` (id gerado; `color` derivada do tipo)
  - `update(id, { name, type, icon }) -> Category | null` (preserva `id`)
  - `delete(id) -> boolean` (lança se houver vínculos)
  - `getUsage(id) -> { transactions, budgets, goals, recurringBills }`
  - `reassignAndDelete(sourceId, targetId) -> { category, target, transactions, budgets, goals, recurringBills, mergedBudgets }`
  - Erros de validação são `Error` com propriedade `field` (`name`, `type`, `usage` ou `target`) e mensagem em português.

- [ ] **Step 1: Write the failing tests**

```js
// frontend/tests/helpers/memoryStorage.js
export function installMemoryStorage() {
  const store = new Map()
  globalThis.localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)) },
    removeItem: key => { store.delete(key) },
    clear: () => { store.clear() },
    key: index => [...store.keys()][index] ?? null,
    get length() { return store.size }
  }
  return store
}
```

```js
// frontend/tests/noSeeding.test.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
await import('../src/services/dataService.js')

test('importar o serviço não cria categorias', () => {
  assert.equal(localStorage.getItem('monevo_categories'), null)
})
```

```js
// frontend/tests/categories.test.js
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
const { dataService } = await import('../src/services/dataService.js')

const CATEGORIES = 'monevo_categories'
const seed = (key, value) => localStorage.setItem(key, JSON.stringify(value))
const stored = key => JSON.parse(localStorage.getItem(key))

beforeEach(() => localStorage.clear())

test('cria, normaliza espaços e persiste', () => {
  const category = dataService.categories.create({ name: '  Contas   de casa  ', type: 'expense', icon: 'Home' })
  assert.equal(category.name, 'Contas de casa')
  assert.equal(category.color, '#f85149')
  assert.deepEqual(stored(CATEGORIES), [category])
})

test('rejeita duplicidade no mesmo tipo ignorando caixa e espaços', () => {
  dataService.categories.create({ name: 'Alimentação', type: 'expense', icon: 'Utensils' })
  assert.throws(
    () => dataService.categories.create({ name: '  alimentação ', type: 'expense', icon: 'Utensils' }),
    error => error.field === 'name' && /Já existe/.test(error.message)
  )
})

test('permite o mesmo nome em tipos diferentes', () => {
  dataService.categories.create({ name: 'Investimentos', type: 'income', icon: 'TrendingUp' })
  assert.doesNotThrow(() => dataService.categories.create({ name: 'Investimentos', type: 'investment', icon: 'BarChart' }))
})

test('edita preservando o id e derivando a cor do tipo', () => {
  const created = dataService.categories.create({ name: 'Salário', type: 'income', icon: 'DollarSign' })
  const updated = dataService.categories.update(created.id, { name: 'Salário CLT', type: 'income', icon: 'Wallet' })
  assert.equal(updated.id, created.id)
  assert.equal(updated.name, 'Salário CLT')
  assert.equal(updated.color, '#3fb950')
})

test('bloqueia troca de tipo quando há vínculos', () => {
  const category = dataService.categories.create({ name: 'Moradia', type: 'expense', icon: 'Home' })
  seed('monevo_transactions', [{ id: 't1', categoryId: category.id, type: 'expense', amount: 100, date: '2026-12-01' }])
  assert.throws(
    () => dataService.categories.update(category.id, { name: 'Moradia', type: 'income', icon: 'Home' }),
    error => error.field === 'type'
  )
})

test('getUsage conta os quatro tipos de vínculo', () => {
  const category = dataService.categories.create({ name: 'Moradia', type: 'expense', icon: 'Home' })
  seed('monevo_transactions', [{ id: 't1', categoryId: category.id }, { id: 't2', categoryId: category.id }])
  seed('monevo_budgets', [{ id: 'b1', categoryId: category.id, monthYear: '2026-12', limit: 100 }])
  seed('monevo_goals', [{ id: 'g1', categoryId: category.id }])
  seed('monevo_recurring_bills', [{ id: 'r1', categoryId: category.id }])
  assert.deepEqual(dataService.categories.getUsage(category.id), {
    transactions: 2, budgets: 1, goals: 1, recurringBills: 1
  })
})

test('delete recusa categoria com vínculos', () => {
  const category = dataService.categories.create({ name: 'Moradia', type: 'expense', icon: 'Home' })
  seed('monevo_transactions', [{ id: 't1', categoryId: category.id }])
  assert.throws(() => dataService.categories.delete(category.id), /vínculos/)
})

test('reassignAndDelete move tudo e soma orçamentos do mesmo mês', () => {
  seed(CATEGORIES, [
    { id: 'cat-1', name: 'Moradia', type: 'expense', color: '#f85149', icon: 'Home' },
    { id: 'cat-2', name: 'Contas', type: 'expense', color: '#f85149', icon: 'CreditCard' }
  ])
  seed('monevo_transactions', [
    { id: 't1', categoryId: 'cat-1', type: 'expense', amount: 100, date: '2026-12-01' },
    { id: 't2', categoryId: 'cat-1', type: 'expense', amount: 200, date: '2026-11-10' }
  ])
  seed('monevo_budgets', [
    { id: 'b1', categoryId: 'cat-1', monthYear: '2026-12', limit: 100 },
    { id: 'b2', categoryId: 'cat-2', monthYear: '2026-12', limit: 250 },
    { id: 'b3', categoryId: 'cat-1', monthYear: '2026-11', limit: 80 }
  ])
  seed('monevo_goals', [{ id: 'g1', categoryId: 'cat-1' }])
  seed('monevo_recurring_bills', [{ id: 'r1', categoryId: 'cat-1' }])

  const result = dataService.categories.reassignAndDelete('cat-1', 'cat-2')

  assert.deepEqual(result, {
    category: { id: 'cat-1', name: 'Moradia', type: 'expense', color: '#f85149', icon: 'Home' },
    target: { id: 'cat-2', name: 'Contas', type: 'expense', color: '#f85149', icon: 'CreditCard' },
    transactions: 2, budgets: 2, goals: 1, recurringBills: 1, mergedBudgets: 1
  })
  assert.deepEqual(dataService.categories.getAll().map(c => c.id), ['cat-2'])
  assert.ok(stored('monevo_transactions').every(t => t.categoryId === 'cat-2'))
  assert.equal(stored('monevo_goals')[0].categoryId, 'cat-2')
  assert.equal(stored('monevo_recurring_bills')[0].categoryId, 'cat-2')
  const budgets = stored('monevo_budgets')
  assert.equal(budgets.length, 2)
  assert.equal(budgets.find(b => b.monthYear === '2026-12').limit, 350)
  assert.equal(budgets.find(b => b.monthYear === '2026-11').limit, 80)
})

test('reassignAndDelete rejeita tipos diferentes e destino igual', () => {
  seed(CATEGORIES, [
    { id: 'e1', name: 'Moradia', type: 'expense', color: '#f85149', icon: 'Home' },
    { id: 'i1', name: 'Salário', type: 'income', color: '#3fb950', icon: 'DollarSign' }
  ])
  assert.throws(() => dataService.categories.reassignAndDelete('e1', 'i1'), error => error.field === 'target')
  assert.throws(() => dataService.categories.reassignAndDelete('e1', 'e1'), error => error.field === 'target')
})

test('categorias antigas cat-* podem ser editadas e excluídas', () => {
  seed(CATEGORIES, [{ id: 'cat-1', name: 'Salário', type: 'income', color: '#3fb950', icon: 'DollarSign' }])
  assert.equal(dataService.categories.update('cat-1', { name: 'Salário antigo', type: 'income', icon: 'Wallet' }).name, 'Salário antigo')
  assert.equal(dataService.categories.delete('cat-1'), true)
  assert.deepEqual(dataService.categories.getAll(), [])
})
```

Add to `frontend/package.json`: `"test": "node --test tests"`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test` (workdir `frontend`).
Expected: FAIL — `initializeStorage` cria as 17 categorias e as validações/`getUsage`/`reassignAndDelete` ainda não existem.

- [ ] **Step 3: Implement the category domain in `dataService.js`**

- Remover `defaultCategories` (linhas 27–45), `initializeStorage` (51–57) e a chamada `initializeStorage()` (251). Não remover nem migrar a chave `monevo_categories` existente.
- Adicionar no topo do módulo:

```js
const CATEGORY_TYPES = ['income', 'expense', 'investment']
const CATEGORY_TYPE_COLORS = { income: '#3fb950', expense: '#f85149', investment: '#1f6feb' }
const normalizeCategoryName = value => String(value ?? '').trim().replace(/\s+/g, ' ')
const categoryNameKey = value => normalizeCategoryName(value).toLocaleLowerCase('pt-BR')
class CategoryError extends Error {
  constructor(field, message) { super(message); this.name = 'CategoryError'; this.field = field }
}
```

- `validateCategoryInput(input, currentId = null)`: nome vazio → `CategoryError('name', 'Informe o nome da categoria')`; tipo fora de `CATEGORY_TYPES` → `CategoryError('type', 'Selecione o tipo')`; duplicado por `type` + `categoryNameKey` (ignorando `currentId`) → `CategoryError('name', 'Já existe uma categoria com este nome neste tipo')`; retorna `{ name, type, icon, color: CATEGORY_TYPE_COLORS[type] }` com `icon` padrão `'CreditCard'` se ausente.
- `create` usa `generateId()` e grava a lista completa por chave.
- `update` localiza; se `type` mudar e `getUsage` tiver qualquer vínculo, lança `CategoryError('type', 'O tipo não pode ser alterado porque esta categoria possui vínculos.')`; grava `{ ...existing, ...validated }` preservando `id`.
- `getUsage` conta por `categoryId` nas quatro chaves, sem normalizar nem apagar nada.
- `delete` lança `CategoryError('usage', 'Esta categoria possui vínculos. Reatribua-os antes de excluir.')` se houver vínculos; senão remove e retorna `true` (ou `false` se não existir).
- `reassignAndDelete`: valida existência, `sourceId !== targetId` e mesmo `type`; reatribui transações, metas e contas recorrentes; para orçamentos, agrupa por `monthYear` — se o destino já tem orçamento no mês, soma `Number(limit)` no destino e remove o de origem; senão move o registro trocando `categoryId`; remove a categoria de origem por último; retorna as contagens do contrato.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`.
Expected: PASS nos 11 testes (1 de import limpo + 10 de categorias).

- [ ] **Step 5: Verify no seeding and no destructive clear remain**

Run: `rg "initializeStorage|defaultCategories" frontend/src` → sem resultados.
Run: `rg "localStorage\.clear" frontend/src` → sem resultados.
Run: `npm run lint` → sem novos erros (warnings preexistentes permitidos).

---

### Task 2: Página de Categorias com exclusão por reatribuição

**Files:**
- Modify: `frontend/src/pages/categories/Categories.jsx`
- Test: browser em `http://localhost:5173/` (fluxo manual assistido)

**Interfaces:**
- Consumes: `categories.getUsage`, `reassignAndDelete`, `delete`, erros com `field` (Task 1); `confirm`, `notify`; `Modal`, `Button`, `Select`.
- Produces: nenhum contrato novo; remove `DEFAULT_CATEGORY_IDS`, `isDefault` e o bloqueio das categorias padrão.

- [ ] **Step 1: Remove o conceito de categoria padrão**

- Apagar `DEFAULT_CATEGORY_IDS` e todas as referências a `isDefault` (badge `Padrão`, `canDelete`, bloco de exclusão e `typeLocked`).
- `typeLocked = Boolean(editingCategory && editingCategory.referenceCount > 0)`.
- Hint do tipo: `O tipo não pode ser alterado porque esta categoria possui vínculos.`
- Validação do formulário usa `categoryNameKey` local (trim + `\s+` + `toLocaleLowerCase('pt-BR')`); nome vazio e duplicidade no mesmo tipo com as mesmas mensagens da Task 1.
- `handleSubmit` envolve `create`/`update` em `try/catch`: erro com `field` `name`/`type` vai para `errors`; demais erros viram toast `tone: 'error'`.

- [ ] **Step 2: Implement the reassignment modal**

Estado novo: `reassignCategory`, `reassignTargetId`, `reassignError`, `isReassigning`.

- `handleDelete(category)`: se `referenceCount === 0`, confirma com o diálogo atual e chama `delete`; se > 0, `setReassignCategory(category)` e abre o modal.
- Modal `size="md"`, título `Reatribuir e excluir categoria`.
  - Texto: `"${category.name}" está em uso e não pode ser excluída sem reatribuir os vínculos.`
  - Resumo com `getUsageSummary(category)` e aviso `Nenhuma movimentação, orçamento, meta ou conta será apagada.`
  - `Select` `Categoria de destino` com categorias do mesmo tipo, exceto a atual; placeholder `Selecione uma categoria`.
  - Se não houver destino: `Crie outra categoria de despesa/receita/investimento antes de excluir esta.` e botão de confirmar desabilitado.
  - `reassignError` exibido abaixo do select.
  - Botões `Cancelar` e `Reatribuir e excluir` (variante `danger`, `loading={isReassigning}`).
- Confirmar: valida destino; chama `reassignAndDelete`; em sucesso fecha modal, `loadData()` e `notify('Categoria excluída e vínculos reatribuídos com sucesso.')`; em erro `field === 'target'` mostra no modal, senão toast de erro.
- Fechar modal limpa `reassignCategory`, `reassignTargetId` e `reassignError`.

- [ ] **Step 3: Exercise the category flows in the browser**

Com o dev server (`npm run dev`, workdir `frontend`) e a aba em `http://localhost:5173/`:

1. `localStorage.removeItem('monevo_categories')` + reload; abrir Categorias → `Nenhuma categoria cadastrada`; recarregar → continua vazio.
2. Criar `Salário` (Receitas), `Moradia` (Despesas), `Renda Fixa` (Investimentos); recarregar → os três persistem.
3. Criar `  moradia ` (Despesas) → erro `Já existe uma categoria com este nome neste tipo`; nenhum card novo.
4. Editar `Moradia` para `Moradia e contas`; recarregar → nome persistido.
5. Excluir `Renda Fixa` sem vínculos → confirmação → card some.
6. Semear via `browser.evaluate` categorias `cat-1`/`cat-2` (despesa) e `cat-3` (receita), uma transação, um orçamento `2026-12`, uma meta e uma conta recorrente apontando para `cat-1`; recarregar Categorias.
7. Excluir `cat-1` → modal mostra os quatro tipos de vínculo; `Cancelar` mantém tudo; reabrir, escolher `cat-2`, confirmar → `localStorage` mostra transação/meta/conta em `cat-2`, orçamento em `cat-2`, `cat-1` ausente e nenhuma transação a menos.
8. Repetir com uma única categoria de despesa vinculada → modal informa que é preciso criar outra e o botão fica desabilitado.
9. Editar `cat-2` e conferir que o seletor de tipo está desabilitado; criar uma categoria sem vínculos e conferir que o tipo pode ser alterado.

- [ ] **Step 4: Verify**

Run: `npm run build` e `npm run lint` (workdir `frontend`).
Expected: build OK; lint sem novos erros.

---

### Task 3: Pagamento de conta recorrente gera despesa vinculada

**Files:**
- Modify: `frontend/src/services/dataService.js:276-280,470-494`
- Modify: `frontend/src/pages/recurring-bills/RecurringBillsPage.jsx:184-218`
- Modify: `frontend/src/pages/Transactions.jsx:98-111,406`
- Create: `frontend/tests/recurringPayments.test.js`

**Interfaces:**
- Produces: `toggleOccurrencePaid(billId, occurrenceDate, paid) -> { bill, transaction, created, removed } | null`. A transação automática tem `recurringBillId` e `recurringOccurrenceDate`.
- Produces: `transactions.delete(id)` remove a transação e, se ela tiver o vínculo de ocorrência, remove o marcador correspondente de `paidOccurrences` da conta (sem apagar a conta).
- Consumes: `generateId`, `getFromStorage`, `saveToStorage`, `normalizeRecurringBill`, `toDateOnlyString`.

- [ ] **Step 1: Write the failing tests**

```js
// frontend/tests/recurringPayments.test.js
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
const { dataService } = await import('../src/services/dataService.js')
const transactionsStored = () => JSON.parse(localStorage.getItem('monevo_transactions') || '[]')

beforeEach(() => localStorage.clear())

function createBill(overrides = {}) {
  return dataService.recurringBills.create({
    description: 'Aluguel', amount: 1200, categoryId: 'cat-home', dueDay: 10,
    startDate: '2026-12-10', endDate: null, frequency: 'monthly', ...overrides
  })
}

test('marcar pago cria uma única despesa com valor, data e categoria da ocorrência', () => {
  const bill = createBill()
  const result = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  const expenses = transactionsStored()
  assert.equal(result.created, true)
  assert.equal(expenses.length, 1)
  assert.deepEqual(
    { description: expenses[0].description, amount: expenses[0].amount, type: expenses[0].type,
      categoryId: expenses[0].categoryId, date: expenses[0].date,
      recurringBillId: expenses[0].recurringBillId, recurringOccurrenceDate: expenses[0].recurringOccurrenceDate },
    { description: 'Aluguel', amount: 1200, type: 'expense', categoryId: 'cat-home', date: '2026-12-10',
      recurringBillId: bill.id, recurringOccurrenceDate: '2026-12-10' }
  )
  assert.equal(result.bill.paidOccurrences.includes('2026-12-10'), true)
})

test('marcar pago duas vezes não duplica a despesa', () => {
  const bill = createBill()
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  const second = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(transactionsStored().length, 1)
  assert.equal(second.created, false)
})

test('editar a despesa preserva o vínculo e desmarcar remove somente ela', () => {
  const bill = createBill()
  const { transaction } = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  dataService.transactions.update(transaction.id, { description: 'Aluguel editado', amount: 1300, categoryId: 'cat-other', date: '2026-12-11' })
  localStorage.setItem('monevo_transactions', JSON.stringify([
    ...transactionsStored(),
    { id: 'manual', description: 'Aluguel', amount: 1200, type: 'expense', categoryId: 'cat-home', date: '2026-12-10' }
  ]))

  const result = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', false)

  assert.equal(result.removed, true)
  assert.deepEqual(transactionsStored().map(t => t.id), ['manual'])
  assert.equal(result.bill.paidOccurrences.includes('2026-12-10'), false)
})

test('excluir a despesa automática desmarca a ocorrência e não afeta manuais', () => {
  const bill = createBill()
  const { transaction } = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  localStorage.setItem('monevo_transactions', JSON.stringify([
    ...transactionsStored(),
    { id: 'manual', description: 'Manual', amount: 10, type: 'expense', categoryId: 'cat-home', date: '2026-12-10' }
  ]))

  dataService.transactions.delete(transaction.id)

  assert.deepEqual(transactionsStored().map(t => t.id), ['manual'])
  assert.equal(dataService.recurringBills.getById(bill.id).paidOccurrences.includes('2026-12-10'), false)
  dataService.transactions.delete('manual')
  assert.equal(dataService.recurringBills.getById(bill.id).paidOccurrences.includes('2026-12-10'), false)
})

test('excluir a conta mantém as despesas históricas', () => {
  const bill = createBill()
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  dataService.recurringBills.delete(bill.id)
  assert.equal(transactionsStored().length, 1)
  assert.equal(transactionsStored()[0].recurringBillId, bill.id)
})

test('alterar valor/categoria da conta não reescreve despesas passadas', () => {
  const bill = createBill()
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  dataService.recurringBills.update(bill.id, { amount: 1500, categoryId: 'cat-new' })
  assert.equal(transactionsStored()[0].amount, 1200)
  assert.equal(transactionsStored()[0].categoryId, 'cat-home')
})

test('desmarcar duas vezes não falha e conta sem categoria gera despesa sem categoria', () => {
  const bill = createBill({ categoryId: null })
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(transactionsStored()[0].categoryId, null)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', false)
  const second = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', false)
  assert.equal(second.removed, false)
  assert.equal(transactionsStored().length, 0)
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/recurringPayments.test.js` (workdir `frontend`).
Expected: FAIL — nenhuma transação é criada e o retorno não tem `created`/`removed`.

- [ ] **Step 3: Implement the idempotent link**

- Em `toggleOccurrencePaid`, normalizar a ocorrência e calcular `dateString` como hoje.
- `paid === true`: procurar em `monevo_transactions` por `t.recurringBillId === bill.id && t.recurringOccurrenceDate === dateString`. Se não existir, criar `{ id: generateId(), description: bill.description, amount: bill.amount, type: 'expense', categoryId: bill.categoryId || null, date: dateString, notes: '', recurringBillId: bill.id, recurringOccurrenceDate: dateString }` e gravar as transações **antes** da conta; se existir, reutilizar sem criar.
- `paid === false`: filtrar somente os registros com o par exato `recurringBillId` + `recurringOccurrenceDate`; gravar apenas se algo foi removido.
- Atualizar `paidOccurrences` via `Set`, ordenar, gravar a conta e retornar `{ bill: updatedBill, transaction, created, removed }`.
- Não filtrar por descrição/valor/data; não fazer backfill de ocorrências antigas.
- Em `transactions.delete(id)`: localizar a transação antes de remover; após gravar a lista sem ela, se `recurringBillId` e `recurringOccurrenceDate` existirem, localizar a conta e remover **somente** aquela data de `paidOccurrences`; nunca apagar a conta. Retornar `false` se a transação não existir.

- [ ] **Step 4: Update the recurring-bills UI feedback**

- `handleToggleOccurrence` usa o retorno: criada → `Pagamento registrado e despesa criada em Movimentações.`; já existia → `Pagamento já estava registrado; nenhuma nova despesa foi criada.`; desmarcado → `Pagamento desmarcado e despesa vinculada removida das movimentações.`
- Ajustar o aviso de exclusão da conta: com pagamentos, `Os marcadores de pagamento serão removidos do cadastro da conta. As despesas já geradas permanecem em Movimentações.`; sem pagamentos, manter que não afeta movimentações.
- Em `Transactions.jsx`, `handleDelete` passa a receber a transação. Se ela tiver `recurringBillId`, a confirmação usa título `Excluir despesa de conta recorrente?`, mensagem `Esta despesa foi gerada pelo pagamento de uma conta recorrente e será removida.` e aviso `A ocorrência voltará a ser marcada como pendente em Contas recorrentes.`; demais transações mantêm o texto atual.

- [ ] **Step 5: Run tests and verify in the browser**

Run: `node --test tests/recurringPayments.test.js` → PASS nos 7 testes.
Browser: criar conta mensal, marcar como pago → toast de criação; abrir Movimentações → despesa única com data/valor/categoria; voltar e desmarcar → despesa some; criar uma movimentação manual igual e desmarcar → a manual permanece; marcar/desmarcar/marcar novamente → continua uma só despesa; excluir a despesa automática em Movimentações → conta volta a pendente e a manual igual permanece; marcar novamente → recria uma única despesa; excluir a conta → despesa histórica permanece.

- [ ] **Step 6: Verify**

Run: `npm test` e `npm run lint` (workdir `frontend`).

---

### Task 4: Primeiro uso sem categorias

**Files:**
- Modify: `frontend/src/pages/PageContent.jsx`
- Modify: `frontend/src/pages/Transactions.jsx:17,319-333`
- Modify: `frontend/src/components/transactions/TransactionFormModal.jsx:51-62,138-147`
- Modify: `frontend/src/pages/budgets/Budgets.jsx:17,167-179,246-254`
- Modify: `frontend/src/pages/settings/Settings.jsx:116-139`
- Test: browser

**Interfaces:**
- Consumes: `onNavigate` (já existe em `App.jsx`), `categories` carregadas nas páginas.
- Produces: `Transactions({ onNavigate })` e `Budgets({ onNavigate })`; nenhuma mudança de contrato de dados.

- [ ] **Step 1: Route navigation to Transactions and Budgets**

Em `PageContent.jsx`: `<Transactions onNavigate={onNavigate} />` e `<Budgets onNavigate={onNavigate} />`.

- [ ] **Step 2: Guide the empty Transactions state**

- `Transactions({ onNavigate })`.
- Quando `filteredTransactions.length === 0` **e** `transactions.length === 0` **e** `categories.length === 0`: título `Comece criando sua primeira categoria`, descrição `As categorias organizam suas receitas e despesas. Crie a primeira para registrar movimentações.`, botão `Criar categoria` chamando `onNavigate('categories')`.
- Quando só não há transações: manter `Comece adicionando sua primeira movimentação.` e o botão que abre o modal.
- Quando há filtros: manter a mensagem atual.

- [ ] **Step 3: Block transaction creation without a category of the type**

Em `TransactionFormModal`:
- `availableCategories` já é derivado do tipo.
- Se `availableCategories.length === 0`, renderizar `<p className="form-hint" role="status">Nenhuma categoria de {rótulo do tipo} cadastrada. Crie uma em Categorias.</p>` logo abaixo do select.
- Em `validateForm`, quando vazio: `newErrors.categoryId = 'Crie uma categoria antes de salvar esta movimentação.'`; o submit permanece bloqueado.

- [ ] **Step 4: Guide and block budgets without expense categories**

Em `Budgets({ onNavigate })`:
- Se `categories.length === 0` (categorias de despesa), o empty state vira título `Crie uma categoria de despesa`, descrição `Orçamentos são definidos por categoria de despesa. Crie a primeira em Categorias.`, botão `Criar categoria de despesa` → `onNavigate('categories')`.
- Se há categorias mas nenhum orçamento no mês, manter o empty state atual.
- No modal, se `categories.length === 0`, mostrar hint `Crie uma categoria de despesa antes de definir um orçamento.` e `validateForm` adiciona `newErrors.categoryId = 'Crie uma categoria de despesa antes de definir um orçamento.'`.

- [ ] **Step 5: Update the reset copy**

Em `Settings.jsx`, trocar `A página será recarregada com os dados padrão.` por `A página será recarregada sem dados e sem categorias.` nas duas ocorrências (warning e toast).

- [ ] **Step 6: Exercise the empty states in the browser**

1. Limpar `monevo_categories` e `monevo_transactions`; recarregar; Movimentações mostra o CTA de categoria e ele navega para Categorias.
2. Criar uma categoria só de receita; abrir Nova movimentação com tipo Despesa → hint e erro ao salvar; trocar para Receita → salva normalmente.
3. Orçamentos sem categorias de despesa → CTA para Categorias; com uma categoria de receita apenas, o modal bloqueia com a mensagem.
4. Metas e Contas recorrentes continuam salvando sem categoria (campo opcional).
5. Configurações → texto do reset menciona estado inicial sem categorias.

- [ ] **Step 7: Verify**

Run: `npm run build` e `npm run lint` (workdir `frontend`); `npm test`.

---

### Task 5: Instalar `fflate` e preparar os dados do relatório

**Files:**
- Modify: `frontend/package.json`, `frontend/package-lock.json` (`npm install fflate`)
- Create: `frontend/src/services/excelExport.js`
- Create: `frontend/tests/excelReport.test.js`

**Interfaces:**
- Produces:
  - `EXPORT_SHEET_NAME = 'Relatório Financeiro'`
  - `buildFinancialReportData(monthYear, transactions, categories, now = new Date()) -> ReportData`
  - `ReportData = { monthYear, periodLabel, generatedAtLabel, fileName, transactions, incomeCents, expenseCents, balanceCents, expenseGroups, totalCount }`
  - `ReportTransaction = { id, date, description, type, categoryId, categoryName, amountCents, notes }`
  - `ExpenseGroup = { key, name, count, totalCents, share, color }`

- [ ] **Step 1: Install the only new dependency**

Run: `npm install fflate` (workdir `frontend`).
Expected: `fflate` em `dependencies`; nenhuma outra dependência nova.

- [ ] **Step 2: Write the failing data tests**

```js
// frontend/tests/excelReport.test.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildFinancialReportData } from '../src/services/excelExport.js'

const categories = [
  { id: 'c1', name: 'Salário', type: 'income', color: '#3fb950' },
  { id: 'c2', name: 'Moradia', type: 'expense', color: '#f85149' },
  { id: 'c3', name: 'Alimentação', type: 'expense', color: '#f85149' },
  { id: 'c4', name: 'Renda Fixa', type: 'investment', color: '#1f6feb' }
]
const mixed = [
  { id: 't1', description: 'Salário de dezembro', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '13º proporcional' },
  { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' },
  { id: 't3', description: 'Mercado', amount: 1200.55, type: 'expense', categoryId: 'c3', date: '2026-12-12', notes: 'Compra do mês' },
  { id: 't4', description: 'Aporte', amount: 900, type: 'investment', categoryId: 'c4', date: '2026-12-15', notes: '' },
  { id: 't5', description: 'Salário novembro', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-11-05', notes: '' },
  { id: 't6', description: 'Sem categoria', amount: 0.05, type: 'expense', categoryId: 'missing', date: '2026-12-31', notes: '' }
]

test('filtra o mês, exclui investimentos e calcula em centavos', () => {
  const report = buildFinancialReportData('2026-12', mixed, categories, new Date(2026, 11, 15, 14, 30))
  assert.equal(report.incomeCents, 500000)
  assert.equal(report.expenseCents, 320060)
  assert.equal(report.balanceCents, 179940)
  assert.equal(report.totalCount, 4)
  assert.deepEqual(report.transactions.map(t => t.id), ['t1', 't2', 't3', 't6'])
  assert.equal(report.transactions[0].amountCents, 500000)
  assert.equal(report.transactions[2].categoryName, 'Alimentação')
  assert.equal(report.transactions[2].notes, 'Compra do mês')
  assert.equal(report.transactions[3].categoryName, 'Sem categoria')
  assert.equal(report.fileName, 'Monevo_Relatorio_Financeiro_2026-12.xlsx')
  assert.equal(report.periodLabel, 'Dezembro de 2026')
  assert.match(report.generatedAtLabel, /15\/12\/2026.*14:30/)
})

test('resumo por categoria é decrescente, com contagem e participação exatas', () => {
  const report = buildFinancialReportData('2026-12', mixed, categories)
  assert.deepEqual(report.expenseGroups.map(g => [g.name, g.count, g.totalCents]), [
    ['Moradia', 1, 200000],
    ['Alimentação', 1, 120055],
    ['Sem categoria', 1, 5]
  ])
  assert.ok(Math.abs(report.expenseGroups.reduce((sum, g) => sum + g.share, 0) - 1) < 1e-12)
  assert.equal(report.expenseGroups[0].color, '#f85149')
  assert.equal(report.expenseGroups[2].color, '#8B949E')
})

test('só receitas: sem grupos de despesa e saldo positivo', () => {
  const report = buildFinancialReportData('2026-12', [mixed[0]], categories)
  assert.equal(report.incomeCents, 500000)
  assert.equal(report.expenseCents, 0)
  assert.equal(report.balanceCents, 500000)
  assert.deepEqual(report.expenseGroups, [])
})

test('só despesas: receita zero e saldo negativo', () => {
  const report = buildFinancialReportData('2026-12', [mixed[1]], categories)
  assert.equal(report.incomeCents, 0)
  assert.equal(report.expenseCents, 200000)
  assert.equal(report.balanceCents, -200000)
})

test('mês vazio: totais zerados e nenhum lançamento', () => {
  const report = buildFinancialReportData('2027-01', mixed, categories)
  assert.equal(report.totalCount, 0)
  assert.equal(report.incomeCents, 0)
  assert.equal(report.expenseCents, 0)
  assert.equal(report.balanceCents, 0)
  assert.deepEqual(report.transactions, [])
  assert.deepEqual(report.expenseGroups, [])
})

test('precisão de centavos não sofre com ponto flutuante', () => {
  const report = buildFinancialReportData('2026-12', [
    { id: 'a', description: 'A', amount: 0.1, type: 'expense', categoryId: 'c2', date: '2026-12-01', notes: '' },
    { id: 'b', description: 'B', amount: 0.2, type: 'expense', categoryId: 'c2', date: '2026-12-02', notes: '' }
  ], categories)
  assert.equal(report.expenseCents, 30)
  assert.equal(report.balanceCents, -30)
  assert.equal(report.expenseGroups[0].totalCents, 30)
})

test('rejeita período inválido', () => {
  for (const value of ['2026-13', '2026-1', '', '12-2026']) {
    assert.throws(() => buildFinancialReportData(value, mixed, categories), /Período inválido/)
  }
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test tests/excelReport.test.js` (workdir `frontend`).
Expected: FAIL — módulo `excelExport.js` não existe.

- [ ] **Step 4: Implement the data layer**

- Validar `monthYear` com `/^\d{4}-(0[1-9]|1[0-2])$/`; senão `throw new Error('Período inválido para exportação.')`.
- Filtrar `date.startsWith(monthYear)` e `type === 'income' || type === 'expense'`; ignorar qualquer outro tipo.
- Converter valores com `Math.round(Number(value) * 100)`; descartar registros com valor não finito.
- Mapear categoria por `id`; ausente → `'Sem categoria'` e cor `'#8B949E'`.
- Ordenar por `date.localeCompare` e, no empate, `description.localeCompare(..., 'pt-BR')`.
- Agrupar despesas por `categoryId || 'sem-categoria'`, somando centavos, contando registros e calculando `share = totalCents / expenseCents` (0 quando não há despesas); ordenar por `totalCents` desc e desempatar por nome.
- `periodLabel` = `formatMonthYear(monthYear)` com a primeira letra maiúscula (importar de `utils/formatters`).
- `generatedAtLabel` = `now.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })`.
- `fileName` = `Monevo_Relatorio_Financeiro_${monthYear}.xlsx`.
- O módulo importa sem efeitos colaterais no Node (exigência dos testes); apenas `exportFinancialExcel` pode tocar `document`, `Blob` e `URL`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/excelReport.test.js` → PASS nos 7 testes.

---

### Task 6: Workbook OOXML com estilos, tabela e resumo

**Files:**
- Modify: `frontend/src/services/excelExport.js`
- Create: `frontend/tests/excelWorkbook.test.js`

**Interfaces:**
- Consumes: `ReportData` da Task 5; `zipSync`, `strToU8` de `fflate`.
- Produces: `buildFinancialWorkbook(reportData) -> Uint8Array`.
- Partes do pacote: `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`, `docProps/app.xml`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/worksheets/sheet1.xml`.

- [ ] **Step 1: Write the failing workbook tests**

```js
// frontend/tests/excelWorkbook.test.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
import { buildFinancialReportData, buildFinancialWorkbook } from '../src/services/excelExport.js'

const categories = [
  { id: 'c1', name: 'Salário', type: 'income', color: '#3fb950' },
  { id: 'c2', name: 'Moradia', type: 'expense', color: '#f85149' },
  { id: 'c3', name: 'Alimentação', type: 'expense', color: '#f85149' }
]
const report = buildFinancialReportData('2026-12', [
  { id: 't1', description: 'Salário & bônus <dez>', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: 'Observação ção' },
  { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' },
  { id: 't3', description: 'Mercado', amount: 1200.55, type: 'expense', categoryId: 'c3', date: '2026-12-12', notes: 'Compra do mês' }
], categories, new Date(2026, 11, 15, 14, 30))

const unzip = data => unzipSync(buildFinancialWorkbook(data))
const sheetOf = parts => strFromU8(parts['xl/worksheets/sheet1.xml'])
const stylesOf = parts => strFromU8(parts['xl/styles.xml'])

test('empacota as partes obrigatórias e a aba correta', () => {
  const parts = unzip(report)
  for (const name of ['[Content_Types].xml', '_rels/.rels', 'docProps/core.xml', 'docProps/app.xml',
    'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']) {
    assert.ok(parts[name], `parte ausente: ${name}`)
  }
  assert.match(strFromU8(parts['xl/workbook.xml']), /name="Relatório Financeiro"/)
  assert.equal(parts['xl/media/image1.png'], undefined)
})

test('cabeçalho, indicadores, tabela e resumo ficam na ordem planejada', () => {
  const sheet = sheetOf(unzip(report))
  assert.match(sheet, /<mergeCell ref="A1:F1"\/>/)
  assert.match(sheet, /<mergeCell ref="A5:D5"\/>/)
  assert.match(sheet, /<autoFilter ref="A48:F51"\/>/)
  assert.ok(sheet.indexOf('Monevo') < sheet.indexOf('Relatório Financeiro'))
  assert.ok(sheet.indexOf('Total de receitas') < sheet.indexOf('Movimentações'))
  assert.ok(sheet.indexOf('Salário &amp; bônus &lt;dez&gt;') > 0)
  assert.ok(sheet.indexOf('Aluguel') < sheet.indexOf('Mercado'))
  assert.ok(sheet.indexOf('Resumo de despesas por categoria') > sheet.indexOf('Mercado'))
  assert.match(sheet, /Observação ção/)
  assert.match(sheet, /Saldo do período/)
})

test('datas e valores usam formatos brasileiros e estilos distintos por tipo', () => {
  const parts = unzip(report)
  const styles = stylesOf(parts)
  const sheet = sheetOf(parts)
  assert.match(styles, /formatCode="R\$ #,##0\.00"/)
  assert.match(styles, /formatCode="dd\/mm\/yyyy"/)
  assert.match(styles, /formatCode="0\.0%"/)
  assert.match(styles, /val="DAFBE1"/)
  assert.match(styles, /val="FFEBE9"/)
  assert.match(sheet, /<v>46361<\/v>/)
  assert.match(sheet, /<v>46366<\/v>/)
  assert.match(sheet, /<v>1200.55<\/v>/)
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/excelWorkbook.test.js` (workdir `frontend`).
Expected: FAIL — `buildFinancialWorkbook` não exportado.

- [ ] **Step 3: Implement the XML builders and fixed layout**

- Helpers: `escapeXml` (`&`, `<`, `>`, `"`, `'`), `xmlTextCell(ref, text, style)`, `numberCell(ref, value, style)`, `toExcelSerial('YYYY-MM-DD')` com `Date.UTC` e base `1899-12-30`, `buildRow`, `buildCols`.
- Estilos (ids fixos em um mapa `STYLE`): título (Calibri 16 branco, fundo `0D1117`), subtítulo (12 branco, `161B22`), seção (11 negrito branco, `1F6FEB`), label, moeda (`R$ #,##0.00`), moeda verde/vermelha, data (`dd/mm/yyyy`), cabeçalho de tabela (branco, `161B22`, borda inferior `1F6FEB`), texto com wrap e borda `D0D7DE`, tipo receita (fonte `3FB950`, fundo `DAFBE1`), tipo despesa (fonte `F85149`, fundo `FFEBE9`), valor verde/vermelho, porcentagem (`0.0%`), mensagem itálica cinza centralizada.
- Layout fixo (linhas 1-based): cabeçalho 1–3; indicadores 5–7 (labels mesclados A:D, valores em E); seção `Gráficos` na linha 9; bloco do gráfico 1 nas linhas 10–27; bloco do gráfico 2 nas linhas 28–45; seção `Movimentações` na linha 47; cabeçalho da tabela na linha 48; dados a partir da 49; resumo após a última linha de dados + 2.
- Indicadores: `Total de receitas`, `Total de despesas`, `Saldo do período`; centavos/100 em células numéricas; saldo com estilo verde/vermelho.
- Tabela: Data (serial), Descrição, Tipo (`Receita`/`Despesa`), Categoria, Valor, Observações; ordenação já vem do relatório; altura da linha = `15 * max(1, ceil(descrição/40), ceil(observações/40))`; AutoFilter `A48:F<última linha>`; sem freeze pane (limitação registrada).
- Vazio: linha 49 mesclada A:F com `Nenhuma receita ou despesa registrada neste período.`
- Resumo: seção própria; cabeçalho A:C mesclado `Categoria`, D `Quantidade`, E `Total gasto`, F `% das despesas`; linhas com nome, contagem, total e `share`; vazio → mescla A:F `Nenhuma despesa no período.`
- Worksheet: `showGridLines="0"`, larguras A 18 / B 34 / C 14 / D 24 / E 16 / F 40, `autoFilter` antes de `mergeCells`, `pageMargins`, `pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"`, `drawing` só quando houver gráficos. Strings sempre `inlineStr` com `xml:space="preserve"`, sem `sharedStrings`. No `workbook.xml`, definir `_xlnm.Print_Area` para `'Relatório Financeiro'!$A$1:$F$<última linha usada>`.
- Pacote: `zipSync` com nível 6 e `[Content_Types].xml` como primeira entrada; `workbook.xml` com `calcPr fullCalcOnLoad="1"`; `core.xml` com título e autor `Monevo`; relacionamentos de workbook para sheet/styles.

- [ ] **Step 4: Run tests and validate with openpyxl**

Run: `node --test tests/excelWorkbook.test.js` → PASS nos 3 testes.
Adicionar um teste que grava `join(tmpdir(), 'monevo-export-sample.xlsx')` com o workbook misto (para validação externa, suíte passa a 4 testes) e roda:
`python -c "import openpyxl, os, tempfile; p=os.path.join(tempfile.gettempdir(),'monevo-export-sample.xlsx'); wb=openpyxl.load_workbook(p); ws=wb.active; print(wb.sheetnames, ws['A1'].value, ws.max_row)"`
Expected: `['Relatório Financeiro'] Monevo <n>` sem erro.

- [ ] **Step 5: Verify**

Run: `npm test` e `npm run lint` (workdir `frontend`).

---

### Task 7: Gráficos nativos de barras e pizza

**Files:**
- Modify: `frontend/src/services/excelExport.js`
- Modify: `frontend/tests/excelWorkbook.test.js`

**Interfaces:**
- Produces: partes `xl/drawings/drawing1.xml`, `xl/drawings/_rels/drawing1.xml.rels`, `xl/charts/chart1.xml`, `xl/charts/chart2.xml` e `xl/worksheets/_rels/sheet1.xml.rels`; overrides correspondentes em `[Content_Types].xml`.
- Referência estrutural validada: `C:\Users\shado\AppData\Local\Temp\chart-reference.xlsx` (xlsxwriter + openpyxl).

- [ ] **Step 1: Write the failing chart tests**

```js
test('gera barras e pizza nativas, sem imagens', () => {
  const parts = unzip(report)
  const bar = strFromU8(parts['xl/charts/chart1.xml'])
  const pie = strFromU8(parts['xl/charts/chart2.xml'])
  const drawing = strFromU8(parts['xl/drawings/drawing1.xml'])
  const rels = strFromU8(parts['xl/drawings/_rels/drawing1.xml.rels'])

  assert.match(bar, /<c:barChart>/)
  assert.match(bar, /\$A\$5:\$A\$6/)
  assert.match(bar, /\$E\$5:\$E\$6/)
  assert.match(bar, /<c:dPt>/)
  assert.match(bar, /val="3FB950"/)
  assert.match(bar, /val="F85149"/)
  assert.match(pie, /<c:pieChart>/)
  assert.match(pie, /<c:showPercent val="1"\/>/)
  assert.match(pie, /\$A\$\d+:\$A\$\d+/)
  assert.match(pie, /<c:dPt>/)
  assert.match(pie, /val="1F6FEB"/)
  assert.match(pie, /val="3FB950"/)
  assert.equal(parts['xl/media/image1.png'], undefined)
  assert.match(drawing, /r:id="rId1"/)
  assert.match(drawing, /r:id="rId2"/)
  assert.match(rels, /Target="..\/charts\/chart1.xml"/)
  assert.match(rels, /Target="..\/charts\/chart2.xml"/)
  assert.match(strFromU8(parts['[Content_Types].xml']), /drawingml.chart\+xml/)
})

test('mês só com receitas omite a pizza e mostra mensagem', () => {
  const incomeOnly = buildFinancialReportData('2026-12', [
    { id: 'i', description: 'Salário', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '' }
  ], categories)
  const parts = unzip(incomeOnly)
  assert.ok(parts['xl/charts/chart1.xml'])
  assert.equal(parts['xl/charts/chart2.xml'], undefined)
  assert.doesNotMatch(strFromU8(parts['[Content_Types].xml']), /chart2\.xml/)
  assert.match(sheetOf(parts), /Nenhuma despesa no período\./)
})

test('mês vazio não gera gráficos nem drawing', () => {
  const empty = buildFinancialReportData('2027-01', [], categories)
  const parts = unzip(empty)
  assert.equal(parts['xl/charts/chart1.xml'], undefined)
  assert.equal(parts['xl/drawings/drawing1.xml'], undefined)
  assert.match(sheetOf(parts), /Nenhuma receita ou despesa registrada neste período\./)
  assert.match(sheetOf(parts), /Nenhuma despesa no período\./)
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/excelWorkbook.test.js` (workdir `frontend`).
Expected: FAIL — partes de chart/drawing ausentes.

- [ ] **Step 3: Implement native charts**

- `chart1.xml` (barras colunadas): título `Receitas x Despesas`; uma série `Total`; categorias `'Relatório Financeiro'!$A$5:$A$6`; valores `'Relatório Financeiro'!$E$5:$E$6`; `<c:dPt>` idx 0 verde `3FB950` e idx 1 vermelho `F85149` (nessa ordem: `spPr`, `dPt`, `dLbls`, `cat`, `val`); data labels com `numFmt R$ #,##0.00` + `showVal`; eixos com IDs fixos; legenda desligada; tamanho visual definido pelo anchor.
- `chart2.xml` (pizza): título `Distribuição das despesas`; série `Despesas por categoria`; categorias e valores nas linhas do resumo (colunas A e E); `showPercent`; legenda à direita; `varyColors`; sem fatias para grupos vazios. Cada fatia recebe um `<c:dPt>` (índice + `spPr` + `solidFill`) com a paleta categórica `1F6FEB`, `3FB950`, `F0883E`, `A371F7`, `39C5CF`, `DB6D28`, `F85149`, `8B949E` (ciclo por índice), pois todas as categorias de despesa compartilham a cor do tipo.
- Drawing: dois `twoCellAnchor` — gráfico 1 de `A10` até `F28` (from row 9/col 0, to row 27/col 5) e gráfico 2 de `A28` até `F46` (from row 27, to row 45); `cNvPr id` 2 e 3; `r:id` rId1/rId2.
- Relações: sheet → drawing; drawing → chart1/chart2; Content Types com overrides de drawing e de cada chart existente.
- Se não houver nenhum lançamento: omitir drawing/charts e usar as mensagens mescladas A10:F27 e A28:F45. Se houver lançamentos mas nenhuma despesa: manter chart1 e mensagem no bloco do chart2. Nunca gerar pizza sem grupos.
- Todos os caches (`strCache`/`numCache`) devem refletir exatamente os valores das células.

- [ ] **Step 4: Run tests and validate charts with openpyxl**

Run: `node --test tests/excelWorkbook.test.js` → PASS nos 3 testes de gráficos (suíte do arquivo fecha em 7).
Run:
`python -c "import openpyxl, os, tempfile; p=os.path.join(tempfile.gettempdir(),'monevo-export-sample.xlsx'); wb=openpyxl.load_workbook(p); ws=wb.active; print(len(ws._charts), [type(c).__name__ for c in ws._charts])"`
Expected: `2 ['BarChart', 'PieChart']`.

- [ ] **Step 5: Verify**

Run: `npm test` e `npm run lint` (workdir `frontend`).

---

### Task 8: Botão e modal de exportação em Movimentações

**Files:**
- Create: `frontend/src/components/transactions/ExcelExportModal.jsx`
- Modify: `frontend/src/pages/Transactions.jsx`
- Modify: `frontend/src/services/excelExport.js` (download `exportFinancialExcel`)
- Modify: `frontend/src/App.css` (apenas se necessário para a prévia)
- Test: browser + download real

**Interfaces:**
- Consumes: `buildFinancialReportData`, `buildFinancialWorkbook` (Tasks 5–7); `useFeedback`, `useValueVisibility`/`maskValue`, `Modal`, `Button`, `Select`, `formatCurrency`.
- Produces: `exportFinancialExcel({ monthYear, transactions, categories }) -> { fileName, count, incomeCents, expenseCents, balanceCents }`; `ExcelExportModal({ isOpen, onClose, initialMonthYear, transactions, categories })`.

- [ ] **Step 1: Implement the download service**

Em `excelExport.js`:
- `exportFinancialExcel` monta o relatório, gera `Uint8Array`, cria `Blob` com `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, dispara um `<a download>` temporário e revoga a URL; retorna `{ fileName, count: report.totalCount, incomeCents, expenseCents, balanceCents }`.
- Não altera filtros nem dados da página.

- [ ] **Step 2: Build the accessible modal**

`ExcelExportModal`:
- Título `Exportar Excel`; `aria-describedby` apontando para o texto de apoio.
- Selects `Mês` (janeiro…dezembro, values `01`…`12`) e `Ano` (anos existentes nas transações + ano atual −5…+5 + ano de `initialMonthYear`, ordenados).
- Inicializa do `initialMonthYear` a cada abertura (`useEffect` em `isOpen`); reset de erro/estado.
- Prévia com `buildFinancialReportData(monthYear, transactions, categories)` em `useMemo`: `X lançamento(s) no período`, receitas e despesas com `maskValue(formatCurrency(...), hideValues)`; com valores ocultos a prévia é mascarada, mas o arquivo exportado mantém os valores reais.
- Se `totalCount === 0`: aviso `Nenhuma receita ou despesa neste período. O arquivo será gerado com as seções vazias.`
- Botões `Cancelar` e `Exportar Excel` (ícone `FileSpreadsheet`); `loading` com texto `Gerando arquivo…`; erro mantém o modal aberto e mostra toast de erro; sucesso fecha e notifica o nome do arquivo.
- Foco inicial no seletor de mês; fechar por Esc/overlay já vem do `Modal`.

- [ ] **Step 3: Add the button to Movimentações**

Em `Transactions.jsx`:
- Estado `isExportModalOpen`.
- Dentro de `.filters-row`, após o botão Avançados, `Button variant="secondary" size="sm"` com `FileSpreadsheet`, texto `Exportar Excel`, `aria-haspopup="dialog"`, `onClick` abre o modal.
- Renderizar `ExcelExportModal` com `initialMonthYear={filters.monthYear}`, as listas completas `transactions`/`categories` e `onClose`.

- [ ] **Step 4: Exercise the export in the browser**

1. Semear via `localStorage` transações de `2026-12` (receita, despesas, investimento) e de `2026-11`; recarregar Movimentações e selecionar dezembro.
2. Abrir `Exportar Excel` → mês/ano iniciam em dezembro/2026; prévia conta somente receitas+despesas; investimento fora.
3. Aplicar busca/tipo/categoria que escondam linhas; exportar mesmo assim → arquivo contém todas as receitas/despesas do mês.
4. `browser.files.list` mostra `Monevo_Relatorio_Financeiro_2026-12.xlsx`; `browser.files.get` copia o arquivo; unzip confirma uma aba, dois charts, tabela com todas as linhas e investimento ausente.
5. Trocar para novembro no modal → prévia e arquivo mudam; filtros da página continuam em dezembro.
6. Mês vazio → arquivo válido com mensagens; toast de sucesso com nome do arquivo.
7. Ativar `Ocultar valores` → a prévia mostra valores mascarados; exportar → o arquivo inspecionado contém os valores reais.
8. Teclado: abrir pelo botão, navegar selects/botões com Tab, fechar com Esc; foco volta ao botão.

- [ ] **Step 5: Verify**

Run: `npm run build`, `npm run lint`, `npm test` (workdir `frontend`).

---

### Task 9: Exclusão livre de categorias e limpeza do perfil

**Files:**
- Modify: `frontend/src/services/dataService.js` (`categories.delete`, helper `detachCategoryRecords`)
- Modify: `frontend/src/pages/categories/Categories.jsx`
- Modify: `frontend/tests/categories.test.js`
- Modify: `frontend/src/App.css` (somente se necessário)
- Dados: perfil do navegador (`monevo_categories` e referências `categoryId` nas demais chaves)

**Interfaces:**
- Consumes: `STORAGE_KEYS`, `getFromStorage`, `saveToStorage`, `getCategoryUsage`, `hasCategoryUsage`, `reassignAndDelete` (Task 1).
- Produces:
  - `dataService.categories.delete(id) -> boolean`: nunca lança por vínculos. Remove a categoria e define `categoryId: null` em transações, orçamentos, metas e contas recorrentes que a referenciavam, sem remover esses registros. Retorna `false` se o id não existe.
  - `reassignAndDelete(sourceId, targetId)` inalterado; a UI o usa quando há destino escolhido.
  - Modal de exclusão com vínculos: destino opcional com a opção explícita “Sem reatribuir (manter sem categoria)”; botão “Reatribuir e excluir” ou “Excluir sem reatribuir”; cancelar mantém tudo.

- [ ] **Step 1: Write/update the failing tests**

Em `frontend/tests/categories.test.js`, substituir o teste `delete recusa categoria com vínculos` por:

```js
test('delete não é bloqueado por vínculos e anula as referências sem apagar registros', () => {
  const category = dataService.categories.create({ name: 'Moradia', type: 'expense', icon: 'Home' })
  seed(CATEGORIES, [category, { id: 'cat-2', name: 'Outras', type: 'expense', color: '#f85149', icon: 'CreditCard' }])
  seed('monevo_transactions', [
    { id: 't1', categoryId: category.id, type: 'expense', amount: 100, date: '2026-12-01' },
    { id: 't2', categoryId: 'cat-2', type: 'expense', amount: 50, date: '2026-12-02' }
  ])
  seed('monevo_budgets', [{ id: 'b1', categoryId: category.id, monthYear: '2026-12', limit: 300 }])
  seed('monevo_goals', [{ id: 'g1', categoryId: category.id }])
  seed('monevo_recurring_bills', [{ id: 'r1', categoryId: category.id }])

  assert.equal(dataService.categories.delete(category.id), true)
  assert.deepEqual(dataService.categories.getAll().map(c => c.id), ['cat-2'])
  const transactions = stored('monevo_transactions')
  assert.equal(transactions.length, 2)
  assert.equal(transactions.find(t => t.id === 't1').categoryId, null)
  assert.equal(transactions.find(t => t.id === 't2').categoryId, 'cat-2')
  assert.equal(stored('monevo_budgets')[0].categoryId, null)
  assert.equal(stored('monevo_goals')[0].categoryId, null)
  assert.equal(stored('monevo_recurring_bills')[0].categoryId, null)
})

test('delete sem vínculos remove a categoria e id inexistente retorna false', () => {
  const category = dataService.categories.create({ name: 'Temporária', type: 'income', icon: 'DollarSign' })
  assert.equal(dataService.categories.delete(category.id), true)
  assert.deepEqual(dataService.categories.getAll(), [])
  assert.equal(dataService.categories.delete(category.id), false)
})
```

Manter os testes de `reassignAndDelete` e os demais.

- [ ] **Step 2: Run tests to verify the updated test fails**

Run: `node --test tests/categories.test.js` (workdir `frontend`).
Expected: FAIL — `delete` lança erro de vínculos.

- [ ] **Step 3: Implement the service change**

Em `dataService.js`:
- Adicionar helper:
```js
function detachCategoryRecords(key, sourceId) {
  let count = 0
  const items = getFromStorage(key).map(item => {
    if (item.categoryId !== sourceId) return item
    count++
    return { ...item, categoryId: null }
  })
  if (count > 0) saveToStorage(key, items)
  return count
}
```
- Em `categories.delete`:
```js
delete: (id) => {
  const categories = getFromStorage(STORAGE_KEYS.categories)
  if (!categories.some(c => c.id === id)) return false
  detachCategoryRecords(STORAGE_KEYS.transactions, id)
  detachCategoryRecords(STORAGE_KEYS.budgets, id)
  detachCategoryRecords(STORAGE_KEYS.goals, id)
  detachCategoryRecords(STORAGE_KEYS.recurringBills, id)
  saveToStorage(STORAGE_KEYS.categories, categories.filter(c => c.id !== id))
  return true
}
```
- Não alterar `reassignAndDelete`, `update` nem validações de nome/tipo.

- [ ] **Step 4: Update the Categories modal for optional destination**

Em `Categories.jsx`:
- Modal de vínculos: título `Excluir categoria`.
- Texto: `"{name}" está em uso. Escolha uma categoria de destino ou exclua sem reatribuir; nenhum lançamento será apagado.`
- Select `reassign-target` sem `required`; usar options com a opção explícita `{ value: '', label: 'Sem reatribuir (manter sem categoria)' }` seguida das categorias do mesmo tipo (não usar `placeholder`, que é uma opção desabilitada no `Select`).
- Remover o `if (!reassignTargetId)` de erro obrigatório; o botão fica sempre habilitado (exceto loading). Sem destinos, mostrar `Não há outra categoria deste tipo. Você pode excluir sem reatribuir; os vínculos ficarão sem categoria.` e manter a opção “Sem reatribuir”.
- `handleConfirmReassign` (ou `handleConfirmDelete`): se `reassignTargetId` → `dataService.categories.reassignAndDelete(...)`, toast `Categoria excluída e vínculos reatribuídos com sucesso.`; senão → `dataService.categories.delete(...)`, toast `Categoria excluída. Os vínculos ficaram sem categoria.` Recarregar dados e fechar.
- Texto do botão: `reassignTargetId ? 'Reatribuir e excluir' : 'Excluir sem reatribuir'`.
- Manter a confirmação simples para categoria sem vínculos e o bloqueio de tipo (`typeLocked`) inalterado.

- [ ] **Step 5: Run tests, build and lint**

Run: `npm test`, `npm run build`, `npm run lint` (workdir `frontend`).
Expected: todos os testes passam; build/lint sem novos erros.

- [ ] **Step 6: Browser acceptance and profile cleanup (controller)**

1. Criar categorias de receita e despesa; vincular uma despesa, um orçamento, uma meta e uma conta recorrente; excluir a categoria pelo modal sem destino → os registros continuam e aparecem como “Sem categoria”/“Categoria desconhecida”/“—”. Recarregar mantém.
2. Repetir com destino → vínculos apontam para o destino; orçamentos do mesmo mês somados; nada apagado.
3. Cancelar no modal mantém categoria e vínculos.
4. Excluir todas as categorias restantes do perfil do usuário (pela UI ou por operação direta apenas em `monevo_categories` e `categoryId` das chaves de vínculo, preservando todos os demais campos/registros). Verificar após reload: `monevo_categories` é `[]`, nenhuma categoria é recriada, e as contagens de transações/orçamentos/metas/contas/investimentos permanecem.
5. Não usar `localStorage.clear()`.

- [ ] **Step 7: Verify**

- `git status --short` sem arquivos fora do frontend/docs.
- Registrar no ledger os dados limpos e a contagem de chaves preservadas.

---

### Task 10: Valores fixos ou variáveis em contas recorrentes

**Files:**
- Modify: `frontend/src/services/dataService.js`
- Modify: `frontend/src/pages/recurring-bills/RecurringBillsPage.jsx`
- Create: `frontend/tests/recurringAmounts.test.js`
- Modify: `frontend/src/App.css` (somente se necessário)

**Interfaces:**
- Consumes: `normalizeRecurringBill`, `generateBillOccurrences`, `toggleOccurrencePaid`, `getFromStorage`, `saveToStorage`, `generateId`, `toDateOnlyString`, `parseDateOnly`, `Select`, `Input`, `Modal`, `useFeedback`.
- Produces:
  - Conta: `amountMode: 'fixed' | 'variable'` (ausente → `fixed`) e `occurrenceAmounts: { 'YYYY-MM-DD': number }` sanitizado.
  - `generateBillOccurrences` usa `occurrenceAmounts[data] ?? bill.amount`; ocorrências pagas refletem o valor da movimentação vinculada quando existir.
  - `dataService.recurringBills.setOccurrenceAmount(billId, occurrenceDate, amount) -> { bill, transaction, transactionUpdated }`; lança erro com `field: 'amountMode'` para conta fixa e `field: 'amount'` para data/valor inválido; retorna `null` se a conta não existe.
  - `toggleOccurrencePaid` cria a despesa com o valor efetivo e captura o valor em `occurrenceAmounts`; desmarcar mantém o override.
  - `update` ao mudar `variable → fixed` remove overrides não pagos e preserva os pagos; `fixed → variable` mantém o valor atual como padrão.
  - UI: “Tipo de valor” no formulário; ação “Editar valor” por ocorrência em contas variáveis; confirmação ao editar ocorrência paga.

- [ ] **Step 1: Write the failing tests**

`frontend/tests/recurringAmounts.test.js`:

```js
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
const { dataService } = await import('../src/services/dataService.js')
const stored = key => JSON.parse(localStorage.getItem(key) || '[]')

beforeEach(() => localStorage.clear())

function createBill(overrides = {}) {
  return dataService.recurringBills.create({
    description: 'Energia', amount: 200, categoryId: 'cat-house', dueDay: 10,
    startDate: '2026-12-10', endDate: null, frequency: 'monthly', ...overrides
  })
}

test('conta existente sem amountMode é normalizada como fixa', () => {
  localStorage.setItem('monevo_recurring_bills', JSON.stringify([
    { id: 'legacy', description: 'Água', amount: 80, categoryId: 'cat-house', dueDay: 5,
      startDate: '2026-12-05', frequency: 'monthly' }
  ]))
  const bill = dataService.recurringBills.getById('legacy')
  assert.equal(bill.amountMode, 'fixed')
  assert.deepEqual(bill.occurrenceAmounts, {})
  const [occurrence] = dataService.recurringBills.getOccurrences('legacy', '2026-12-01', '2026-12-31')
  assert.equal(occurrence.amount, 80)
})

test('conta variável edita uma ocorrência sem afetar as demais', () => {
  const bill = createBill({ amountMode: 'variable' })
  const result = dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 275.5)
  assert.equal(result.transaction, null)
  assert.equal(result.transactionUpdated, false)
  const occurrences = dataService.recurringBills.getOccurrences(bill.id, '2026-12-01', '2027-02-28')
  assert.equal(occurrences.find(o => o.dueDate === '2026-12-10').amount, 275.5)
  assert.equal(occurrences.find(o => o.dueDate === '2027-01-10').amount, 200)
  assert.equal(dataService.recurringBills.getById(bill.id).amount, 200)
})

test('marcar paga usa o valor da ocorrência e o histórico o preserva', () => {
  const bill = createBill({ amountMode: 'variable' })
  dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 275.5)
  const result = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(result.created, true)
  assert.equal(stored('monevo_transactions')[0].amount, 275.5)
  assert.equal(result.bill.occurrenceAmounts['2026-12-10'], 275.5)

  dataService.recurringBills.update(bill.id, { amount: 999 })
  const paid = dataService.recurringBills.getOccurrences(bill.id, '2026-12-01', '2026-12-31')[0]
  assert.equal(paid.amount, 275.5)
  assert.equal(stored('monevo_transactions')[0].amount, 275.5)
})

test('editar valor de ocorrência paga atualiza a despesa vinculada sem duplicar', () => {
  const bill = createBill({ amountMode: 'variable' })
  const { transaction } = dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  localStorage.setItem('monevo_transactions', JSON.stringify([
    ...stored('monevo_transactions'),
    { id: 'manual', description: 'Energia', amount: 200, type: 'expense', categoryId: 'cat-house', date: '2026-12-10' }
  ]))

  const result = dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 310)
  assert.equal(result.transactionUpdated, true)
  assert.equal(result.transaction.id, transaction.id)
  const transactions = stored('monevo_transactions')
  assert.equal(transactions.length, 2)
  assert.equal(transactions.find(t => t.id === transaction.id).amount, 310)
  assert.equal(transactions.find(t => t.id === 'manual').amount, 200)
})

test('desmarcar remove só a despesa e preserva o valor para remarcar', () => {
  const bill = createBill({ amountMode: 'variable' })
  dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 275.5)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', false)
  assert.equal(stored('monevo_transactions').length, 0)
  assert.equal(dataService.recurringBills.getById(bill.id).occurrenceAmounts['2026-12-10'], 275.5)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(stored('monevo_transactions')[0].amount, 275.5)
})

test('setOccurrenceAmount valida modo, valor, data e existência da conta', () => {
  const fixed = createBill()
  assert.throws(
    () => dataService.recurringBills.setOccurrenceAmount(fixed.id, '2026-12-10', 100),
    error => error.field === 'amountMode'
  )
  const variable = createBill({ amountMode: 'variable' })
  assert.throws(
    () => dataService.recurringBills.setOccurrenceAmount(variable.id, '2026-12-10', 0),
    error => error.field === 'amount'
  )
  assert.throws(
    () => dataService.recurringBills.setOccurrenceAmount(variable.id, '2026-13-40', 100),
    error => error.field === 'amount'
  )
  assert.equal(dataService.recurringBills.setOccurrenceAmount('missing', '2026-12-10', 100), null)
})

test('mudar de variável para fixo remove overrides não pagos e preserva os pagos', () => {
  const bill = createBill({ amountMode: 'variable' })
  dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 250)
  dataService.recurringBills.setOccurrenceAmount(bill.id, '2027-01-10', 300)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)

  const updated = dataService.recurringBills.update(bill.id, { amountMode: 'fixed' })
  assert.equal(updated.amountMode, 'fixed')
  assert.deepEqual(updated.occurrenceAmounts, { '2026-12-10': 250 })
  assert.equal(stored('monevo_transactions')[0].amount, 250)
  const next = dataService.recurringBills.getOccurrences(bill.id, '2027-01-01', '2027-01-31')[0]
  assert.equal(next.amount, 200)
})

test('relatório mensal usa o valor efetivo da ocorrência variável', async () => {
  const { buildFinancialReportData } = await import('../src/services/excelExport.js')
  const bill = createBill({ amountMode: 'variable' })
  dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 275.5)
  dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  const report = buildFinancialReportData('2026-12', dataService.transactions.getAll(), [])
  assert.equal(report.expenseCents, 27550)
  assert.equal(report.totalCount, 1)
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/recurringAmounts.test.js` (workdir `frontend`).
Expected: FAIL — `amountMode`/`occurrenceAmounts` inexistentes e `setOccurrenceAmount` não é função.

- [ ] **Step 3: Implement the service model**

Em `dataService.js`:
- `normalizeRecurringBill`:
  - `amountMode = bill.amountMode === 'variable' ? 'variable' : 'fixed'`.
  - Sanitizar `occurrenceAmounts`: apenas chaves com `toDateOnlyString(date)` válido e valores `Number.isFinite` > 0; descartar o resto. Retornar `amountMode` e `occurrenceAmounts` no objeto normalizado.
- `generateBillOccurrences`: usar `amount: normalizedBill.occurrenceAmounts[dateString] ?? normalizedBill.amount` e incluir `amountMode`.
- Helper de pós-processamento: para ocorrências `paid`, se houver transação com `recurringBillId === occurrence.billId` e `recurringOccurrenceDate === occurrence.dueDate`, usar `amount` dessa transação. Aplicar em `getUpcoming`, `getOccurrences` e `getNextOccurrence`.
- `setOccurrenceAmount`:
  - Buscar a conta; `null` se não existe; normalizar.
  - Se `amountMode !== 'variable'` → `Error` com `field: 'amountMode'`.
  - Validar data (`toDateOnlyString`) e valor finito > 0 → `Error` com `field: 'amount'`.
  - Gravar `{ ...bill.occurrenceAmounts, [date]: amount }`.
  - Se a ocorrência está em `paidOccurrences`, localizar a transação vinculada exata e atualizar `amount` sem criar outra; retornar `transactionUpdated: true` (ou `false` se não houver).
  - Retornar `{ bill, transaction, transactionUpdated }`.
- `toggleOccurrencePaid`:
  - Valor efetivo = `bill.occurrenceAmounts[dateString] ?? bill.amount`.
  - Ao marcar: se não houver transação vinculada, criar despesa com o valor efetivo; se houver, capturar `transaction.amount`; gravar o valor capturado em `occurrenceAmounts[dateString]`.
  - Ao desmarcar: manter `occurrenceAmounts` e remover apenas a transação vinculada.
- `update`:
  - Normalizar a conta anterior e a atualizada.
  - Se `previous.amountMode === 'variable' && updated.amountMode === 'fixed'`, manter em `occurrenceAmounts` somente as datas presentes em `paidOccurrences`.
  - `fixed → variable` não cria overrides; o valor atual permanece como padrão.
- `create`: continua passando pelo `normalizeRecurringBill`, agora preservando `amountMode` e overrides enviados.

- [ ] **Step 4: Build the UI for fixed/variable amounts**

Em `RecurringBillsPage.jsx`:
- `createEmptyForm()` ganha `amountMode: 'fixed'`.
- `handleOpenModal(bill)` usa `amountMode: bill.amountMode || 'fixed'`.
- Formulário:
  - `Select` “Tipo de valor” (`name="amountMode"`) com opções `Fixo` (`fixed`) e `Variável` (`variable`), próximo ao valor/frequência.
  - Rótulo do campo de valor: `Valor padrão` quando variável, `Valor` quando fixo. Dica em modo variável: `Cada ocorrência pode ter um valor próprio, ajustado em Próximos vencimentos.`
  - `handleSubmit` envia `amountMode`.
- Card da conta:
  - Badge `Valor variável` quando `bill.amountMode === 'variable'`; rótulo do valor `Valor padrão` nesse modo (fixo continua `Valor`).
- Próximos vencimentos:
  - Para ocorrências de contas `variable`, adicionar ação `Editar valor` na coluna Ações; aumentar a largura da coluna o suficiente (ex.: `210px`).
  - Estado `editingOccurrence` (objeto da ocorrência), `occurrenceAmount`, `occurrenceError`, `isSavingAmount`.
  - Modal `Editar valor da ocorrência` com descrição, data, badge `Paga` se paga, campo numérico `Valor da ocorrência` (`step="0.01" min="0.01"`) e rodapé Cancelar / Salvar valor.
  - Se a ocorrência estiver paga, mostrar aviso: `Esta ocorrência já foi paga. Ao salvar, a despesa vinculada será atualizada; nenhuma nova despesa será criada.` e pedir confirmação via `confirm()` antes de chamar o serviço.
  - Validação local de valor > 0; mapear `error.field === 'amount'` para o erro do campo e demais erros para toast.
  - Sucesso: notificar `Valor da ocorrência atualizado.` ou, se paga/atualizada, `Valor da ocorrência atualizado e despesa vinculada ajustada.`; fechar modal e `loadData()`.
  - O botão `Editar valor` deve ter `aria-label` incluindo a data; o modal fecha por Escape/overlay e devolve o foco.
- Não alterar `handleToggleOccurrence` além de manter o uso do serviço; a UI continua informando criação/remoção.

- [ ] **Step 5: Run tests, build and lint**

Run: `npm test`, `npm run build`, `npm run lint` (workdir `frontend`).
Expected: todos os testes passam (inclui os 8 novos de `recurringAmounts.test.js`); build/lint limpos.

- [ ] **Step 6: Exercise in the browser (controller)**

1. Conta fixa: formulário mostra “Fixo”; próxima ocorrência não mostra “Editar valor”; marcar/desmarcar mantém o comportamento da Task 3.
2. Conta variável: criar com valor padrão; “Editar valor” disponível nas ocorrências; salvar valor diferente para uma ocorrência → somente ela muda; o valor padrão do card permanece.
3. Marcar a ocorrência editada como paga → a despesa em Movimentações tem o valor específico; editar o valor da ocorrência paga → confirmação; cancelar não altera; confirmar atualiza a despesa vinculada, sem duplicar; lista e card refletem.
4. Desmarcar a ocorrência → despesa vinculada removida; valor da ocorrência permanece; remarcar usa o mesmo valor.
5. Alterar o valor padrão da conta → ocorrências pagas mantêm o valor histórico; as pendentes sem override usam o novo valor.
6. Exportar o mês pelo modal → despesa gerada aparece uma única vez com o valor efetivo.
7. Conta antiga sem `amountMode` (inserida direto no localStorage) comporta-se como fixa.
8. Teclado/foco: abrir “Editar valor”, navegar campos, Escape fecha, foco retorna ao botão; sem erros no console.

- [ ] **Step 7: Verify**

Run: `npm test`, `npm run build`, `npm run lint` (workdir `frontend`).
Confirmar que o perfil voltou a ter zero categorias após os testes (limpar dados de teste criados).

---

### Task 11: Regressão completa, limpeza e relatório final

**Files:** nenhum código novo; apenas verificação e limpeza dos dados de teste.

- [ ] **Step 1: Run the complete automated suite**

Run: `npm test` (workdir `frontend`) → todos os arquivos passam.
Run: `npm run build` → build sem erro.
Run: `npm run lint` → sem novos erros (warnings preexistentes listados).

- [ ] **Step 2: Re-run the export validation**

Gerar o sample novamente, abrir com openpyxl e confirmar: uma aba, dois charts nativos, formatos `R$ #,##0.00`/`dd/mm/yyyy`/`0.0%`, `autoFilter`, sem mídia.
Inspecionar `[Content_Types].xml`, `workbook.xml`, `chart1.xml`, `chart2.xml`, `drawing1.xml` e relações.

- [ ] **Step 3: Browser regression checklist**

Com um conjunto temporário de dados (2 categorias de cada tipo, transações em dois meses, orçamento, meta, conta recorrente fixa e variável, investimento):

- Dashboard: indicadores, gráficos e empty states sem erro; investimentos não entram em receitas/despesas.
- Movimentações: CRUD, busca, filtros, ordenação, período, ocultar valores, exportação.
- Categorias: CRUD, duplicidade, tipo bloqueado com vínculo, exclusão com e sem destino, cancelamento; após excluir todas as categorias, telas seguem funcionando e formulários orientam a criar categoria.
- Contas recorrentes: criar conta fixa e variável, editar ocorrência, marcar/desmarcar pago, despesa única com valor efetivo, editar ocorrência paga com confirmação, excluir conta mantendo histórico.
- Orçamentos: criar/editar/excluir, progresso e soma após reatribuição; comportamento sem categoria.
- Metas: criar/editar/excluir com e sem categoria.
- Investimentos: aporte com categoria de investimento, empty state sem categoria.
- Configurações: salvar, exportar/importar JSON, reset sem `localStorage.clear()`.
- Atalhos existentes e persistência após reload.
- Console sem erros novos.

- [ ] **Step 4: Clean test data and leave the profile at zero categories**

Remover somente os dados criados para teste via UI ou `localStorage.removeItem`/escrita pontual das chaves `monevo_*` usadas. O estado final do perfil deve ser: `monevo_categories = []` (nenhuma categoria recriada após reload) e os demais dados originais preservados com `categoryId` nulo onde aplicável. Não usar `clear()`.

- [ ] **Step 5: Confirm scope and prepare the delivery report**

- `git status --short` deve mostrar apenas arquivos do frontend/docs; nenhum arquivo de backend, Prisma, PostgreSQL ou autenticação.
- Confirmar que não houve commit/push.
- Relatório final: mudanças, arquivos, dependências (`fflate`), testes executados e resultados, `npm run build`, `npm run lint`, limitações (sem freeze pane; sem backfill de pagamentos antigos; sem seletor de cor por categoria; validação de abertura no Excel real limitada ao openpyxl/estrutura OOXML; exclusão sem destino anula referências; contas antigas tratadas como fixas; overrides não pagos removidos ao voltar para fixo) e confirmação explícita de que backend/PostgreSQL não foram tocados e de que o perfil ficou com zero categorias.

---

## Self-Review Notes

- Cobertura do spec: seeding removido (Task 1), CRUD (Tasks 1–2), exclusão livre e limpeza do perfil (Task 9), recorrentes com vínculo idempotente (Task 3), valores fixos/variáveis em recorrentes (Task 10), primeiro uso (Task 4), dados/Excel (Tasks 5–8), regressão/entrega (Task 11).
- Contratos consistentes: `categories.delete` (anulação) e `reassignAndDelete` (destino) usados pela UI de Categorias; `ReportData` usado pelo writer e pelo modal; `amountMode`/`occurrenceAmounts`/`setOccurrenceAmount` usados pela página de contas e pela exportação via transações.
- Nenhum passo de commit, conforme restrição do usuário.
