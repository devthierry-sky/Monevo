import { apiClient } from './api/apiClient.js'
import { normalizeRecurringBill, toDateOnlyString } from './recurringOccurrences.js'
import { LOCAL_PREFERENCE_KEYS } from './preferences.js'

export { LOCAL_PREFERENCE_KEYS }

export const LEGACY_STORAGE_KEYS = {
  categories: 'monevo_categories',
  investments: 'monevo_investments',
  recurringBills: 'monevo_recurring_bills',
  transactions: 'monevo_transactions',
  budgets: 'monevo_budgets',
  goals: 'monevo_goals'
}

export const MIGRATION_STATUS_KEY = 'monevo_migration_status'

const MONTH_YEAR_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

// Rotas administrativas exigem header customizado (força preflight no navegador)
// e têm timeout maior por causa de backups grandes.
const MAINTENANCE_OPTIONS = {
  headers: { 'X-Monevo-Admin': 'true' },
  timeoutMs: 120000
}
const TRANSACTION_TYPES = ['income', 'expense', 'investment']
const FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'yearly']

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => (value === null || value === undefined ? '' : String(value).trim())
const number = value => {
  if (value === null || value === undefined || value === '') return NaN
  return Number(value)
}
const optionalNumber = value => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}
const dateOnly = value => {
  const parsed = toDateOnlyString(value)
  return parsed || null
}
const monthYear = value => (MONTH_YEAR_PATTERN.test(text(value)) ? text(value) : null)
const nullableId = value => (text(value) ? text(value) : null)

function readJson(key) {
  const raw = localStorage.getItem(key)
  if (!raw) return { value: null, error: null }
  try {
    return { value: JSON.parse(raw), error: null }
  } catch {
    return { value: null, error: `O conteúdo de "${key}" não é um JSON válido.` }
  }
}

export function readLegacyData() {
  const issues = []
  const data = {}
  let total = 0

  for (const [entity, key] of Object.entries(LEGACY_STORAGE_KEYS)) {
    const { value, error } = readJson(key)

    if (error) {
      issues.push({ level: 'error', entity, id: null, message: error })
      data[entity] = []
      continue
    }

    if (value === null) {
      data[entity] = []
      continue
    }

    if (!Array.isArray(value)) {
      issues.push({
        level: 'error',
        entity,
        id: null,
        message: `A chave "${key}" deveria conter uma lista de registros.`
      })
      data[entity] = []
      continue
    }

    data[entity] = value
    total += value.length
  }

  return { data, issues, total }
}

export function hasLegacyData() {
  return Object.values(LEGACY_STORAGE_KEYS).some(key => {
    const raw = localStorage.getItem(key)
    if (!raw) return false
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.length > 0 : true
    } catch {
      return true
    }
  })
}

function pushIssue(issues, level, entity, id, message) {
  issues.push({ level, entity, id: id ?? null, message })
}

function normalizeCategory(record, index, issues) {
  const id = text(record.id) || `local-category-${index}`
  const name = text(record.name)
  const type = text(record.type)

  if (!name) pushIssue(issues, 'error', 'categories', id, 'Categoria sem nome.')
  if (!TRANSACTION_TYPES.includes(type)) {
    pushIssue(issues, 'error', 'categories', id, `Tipo de categoria inválido: "${type}".`)
  }

  return {
    id,
    name,
    type,
    icon: record.icon ?? null,
    color: record.color ?? null
  }
}

function normalizeInvestment(record, index, issues) {
  const id = text(record.id) || `local-investment-${index}`
  const name = text(record.name)
  const amount = number(record.amount)
  const date = dateOnly(record.date)

  if (!name) pushIssue(issues, 'error', 'investments', id, 'Investimento sem nome.')
  if (!Number.isFinite(amount) || amount <= 0) {
    pushIssue(issues, 'error', 'investments', id, 'Investimento com valor inválido.')
  }
  if (!date) pushIssue(issues, 'error', 'investments', id, 'Investimento com data inválida.')

  if (Array.isArray(record.dividends) && record.dividends.length > 0) {
    pushIssue(
      issues,
      'warning',
      'investments',
      id,
      'Dividendos registrados localmente não têm campo correspondente no backend e não serão migrados.'
    )
  }

  return {
    id,
    name,
    type: text(record.type) || 'Outros investimentos',
    institution: text(record.institution),
    amount,
    date,
    notes: record.notes ?? null,
    ticker: record.ticker ?? null,
    cdiPercent: optionalNumber(record.cdiPercent),
    quantity: optionalNumber(record.quantity),
    currentPrice: optionalNumber(record.currentPrice)
  }
}

function normalizeRecurringBillRecord(record, index, issues) {
  const id = text(record.id) || `local-bill-${index}`

  if (!record.startDate && !record.dueDate) {
    pushIssue(
      issues,
      'error',
      'recurringBills',
      id,
      'Conta recorrente sem data inicial (startDate/dueDate); não é possível migrar com segurança.'
    )
  }

  const normalized = normalizeRecurringBill(record)

  if (!text(normalized.description)) {
    pushIssue(issues, 'error', 'recurringBills', id, 'Conta recorrente sem descrição.')
  }
  if (!Number.isFinite(Number(normalized.amount)) || Number(normalized.amount) <= 0) {
    pushIssue(issues, 'error', 'recurringBills', id, 'Conta recorrente com valor inválido.')
  }
  if (!dateOnly(normalized.startDate)) {
    pushIssue(issues, 'error', 'recurringBills', id, 'Conta recorrente sem data inicial válida.')
  }
  if (!FREQUENCIES.includes(normalized.frequency)) {
    pushIssue(issues, 'error', 'recurringBills', id, 'Frequência inválida.')
  }

  return {
    id,
    description: text(normalized.description),
    amount: Number(normalized.amount),
    amountMode: normalized.amountMode,
    categoryId: nullableId(normalized.categoryId),
    dueDay: Number(normalized.dueDay),
    frequency: normalized.frequency,
    startDate: dateOnly(normalized.startDate),
    endDate: normalized.endDate ? dateOnly(normalized.endDate) : null,
    paidOccurrences: normalized.paidOccurrences,
    occurrenceAmounts: normalized.occurrenceAmounts,
    legacyStatusMigrated: true
  }
}

function normalizeTransaction(record, index, issues) {
  const id = text(record.id) || `local-transaction-${index}`
  const amount = number(record.amount)
  const date = dateOnly(record.date)
  let type = text(record.type)

  if (!text(record.description)) {
    pushIssue(issues, 'error', 'transactions', id, 'Movimentação sem descrição.')
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    pushIssue(issues, 'error', 'transactions', id, 'Movimentação com valor inválido.')
  }
  if (!date) pushIssue(issues, 'error', 'transactions', id, 'Movimentação com data inválida.')

  // O tipo "dividend" existia apenas no frontend antigo; o backend só aceita
  // income/expense/investment. Preserva o valor como receita e avisa.
  if (type === 'dividend') {
    pushIssue(
      issues,
      'warning',
      'transactions',
      id,
      'Tipo "dividend" não existe no backend; a movimentação será migrada como "income".'
    )
    type = 'income'
  }

  if (!TRANSACTION_TYPES.includes(type)) {
    pushIssue(issues, 'error', 'transactions', id, `Tipo de movimentação inválido: "${type}".`)
  }

  return {
    id,
    description: text(record.description),
    amount,
    type,
    date,
    categoryId: nullableId(record.categoryId),
    notes: record.notes ?? null,
    recurringBillId: nullableId(record.recurringBillId),
    recurringOccurrenceDate: record.recurringOccurrenceDate
      ? dateOnly(record.recurringOccurrenceDate)
      : null,
    investmentId: nullableId(record.investmentId)
  }
}

function normalizeBudget(record, index, issues) {
  const id = text(record.id) || `local-budget-${index}`
  const month = monthYear(record.monthYear)
  const limit = number(record.limit)

  if (!month) pushIssue(issues, 'error', 'budgets', id, 'Orçamento com mês inválido (use YYYY-MM).')
  if (!Number.isFinite(limit) || limit <= 0) {
    pushIssue(issues, 'error', 'budgets', id, 'Orçamento com limite inválido.')
  }

  return {
    id,
    monthYear: month,
    categoryId: nullableId(record.categoryId),
    limit
  }
}

function normalizeGoal(record, index, issues) {
  const id = text(record.id) || `local-goal-${index}`
  const targetAmount = number(record.targetAmount)
  const currentAmount = number(record.currentAmount ?? 0)
  const deadline = dateOnly(record.deadline)

  if (!text(record.name)) pushIssue(issues, 'error', 'goals', id, 'Meta sem nome.')
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    pushIssue(issues, 'error', 'goals', id, 'Meta com valor alvo inválido.')
  }
  if (!Number.isFinite(currentAmount) || currentAmount < 0) {
    pushIssue(issues, 'error', 'goals', id, 'Meta com valor atual inválido.')
  }
  if (!deadline) pushIssue(issues, 'error', 'goals', id, 'Meta sem data limite válida.')

  return {
    id,
    name: text(record.name),
    targetAmount,
    currentAmount,
    deadline,
    categoryId: nullableId(record.categoryId)
  }
}

function normalizeOccurrence(record, index, issues) {
  const id = text(record.id) || `local-occurrence-${index}`
  const recurringBillId = text(record.recurringBillId)
  const dueDate = dateOnly(record.dueDate)
  const amount = number(record.amount)

  if (!recurringBillId) {
    pushIssue(issues, 'error', 'recurringBillOccurrences', id, 'Ocorrência sem conta recorrente.')
  }
  if (!dueDate) {
    pushIssue(issues, 'error', 'recurringBillOccurrences', id, 'Ocorrência sem data válida.')
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    pushIssue(issues, 'error', 'recurringBillOccurrences', id, 'Ocorrência com valor inválido.')
  }

  return {
    id,
    recurringBillId,
    dueDate,
    amount,
    isPaid: record.isPaid === true,
    paidAt: record.paidAt ?? null,
    transactionId: nullableId(record.transactionId)
  }
}

function duplicateIds(records, entity, issues) {
  const seen = new Set()
  for (const record of records) {
    if (seen.has(record.id)) {
      pushIssue(issues, 'error', entity, record.id, 'ID duplicado nos dados locais.')
    }
    seen.add(record.id)
  }
}

/**
 * Converte os dados locais (legado ou backup) no contrato aceito pelo backend,
 * coletando erros e avisos antes de qualquer importação.
 */
export function buildMigrationPayload(source) {
  const issues = Array.isArray(source?.issues) ? [...source.issues] : []
  const input = source?.data ?? source ?? {}

  const data = {
    categories: (input.categories || []).map((record, index) => normalizeCategory(record, index, issues)),
    investments: (input.investments || []).map((record, index) => normalizeInvestment(record, index, issues)),
    recurringBills: (input.recurringBills || []).map((record, index) => normalizeRecurringBillRecord(record, index, issues)),
    transactions: (input.transactions || []).map((record, index) => normalizeTransaction(record, index, issues)),
    budgets: (input.budgets || []).map((record, index) => normalizeBudget(record, index, issues)),
    goals: (input.goals || []).map((record, index) => normalizeGoal(record, index, issues)),
    recurringBillOccurrences: (input.recurringBillOccurrences || [])
      .map((record, index) => normalizeOccurrence(record, index, issues))
  }

  for (const [entity, records] of Object.entries(data)) {
    duplicateIds(records, entity, issues)
  }

  const counts = Object.fromEntries(
    Object.entries(data).map(([entity, records]) => [entity, records.length])
  )

  return {
    data,
    issues,
    counts,
    total: Object.values(counts).reduce((sum, count) => sum + count, 0),
    hasErrors: issues.some(issue => issue.level === 'error')
  }
}

export function previewLocalMigration() {
  return buildMigrationPayload(readLegacyData())
}

async function reconcileMigration(data) {
  const snapshot = await apiClient.get('/maintenance/export', MAINTENANCE_OPTIONS)
  const {
    categories = [],
    investments = [],
    recurringBills = [],
    recurringBillOccurrences = [],
    transactions = [],
    budgets = [],
    goals = []
  } = snapshot ?? {}

  const nameKey = value => text(value).toLocaleLowerCase('pt-BR')
  const result = {}

  const reconcile = (entity, localRecords, serverRecords, matches) => {
    const missing = localRecords
      .filter(record => !serverRecords.some(server => matches(record, server)))
      .map(record => record.id)

    result[entity] = {
      local: localRecords.length,
      found: localRecords.length - missing.length,
      missing
    }
  }

  reconcile('categories', data.categories, categories, (local, server) =>
    local.id === server.id || (nameKey(local.name) === nameKey(server.name) && local.type === server.type)
  )
  reconcile('investments', data.investments, investments, (local, server) =>
    local.id === server.id || (nameKey(local.name) === nameKey(server.name) && local.type === server.type)
  )
  reconcile('recurringBills', data.recurringBills, recurringBills, (local, server) =>
    local.id === server.id ||
    (nameKey(local.description) === nameKey(server.description) &&
      dateOnly(server.startDate) === local.startDate &&
      server.frequency === local.frequency &&
      server.dueDay === local.dueDay)
  )
  reconcile('recurringBillOccurrences', data.recurringBillOccurrences, recurringBillOccurrences, (local, server) =>
    local.id === server.id ||
    (local.recurringBillId === server.recurringBillId &&
      local.dueDate === dateOnly(server.dueDate))
  )
  reconcile('transactions', data.transactions, transactions, (local, server) => local.id === server.id)
  reconcile('budgets', data.budgets, budgets, (local, server) =>
    local.id === server.id ||
    (local.monthYear === server.monthYear && (local.categoryId || null) === (server.categoryId || null))
  )
  reconcile('goals', data.goals, goals, (local, server) =>
    local.id === server.id ||
    (nameKey(local.name) === nameKey(server.name) && dateOnly(server.deadline) === local.deadline)
  )

  return result
}

export async function migrateLocalData() {
  const preview = previewLocalMigration()

  if (preview.hasErrors) {
    return { ...preview, imported: false }
  }

  if (preview.total === 0) {
    return { ...preview, imported: false, empty: true }
  }

  const report = await apiClient.post('/maintenance/import', {
    mode: 'merge',
    data: preview.data
  }, MAINTENANCE_OPTIONS)

  // A importação já aconteceu; uma falha de reconciliação é um aviso, não
  // deve fazer o usuário acreditar que nada foi migrado.
  let reconciliation = null
  let reconciliationError = null

  try {
    reconciliation = await reconcileMigration(preview.data)
  } catch (error) {
    reconciliationError = error?.message || 'Não foi possível reconciliar os dados com o servidor.'
  }

  const status = {
    migratedAt: new Date().toISOString(),
    report,
    reconciliation,
    reconciliationError
  }

  // A cópia local é preservada; apenas o status é registrado.
  localStorage.setItem(MIGRATION_STATUS_KEY, JSON.stringify(status))

  return { ...preview, imported: true, report, reconciliation, reconciliationError }
}

export function readMigrationStatus() {
  const { value } = readJson(MIGRATION_STATUS_KEY)
  return isObject(value) ? value : null
}

export function clearLegacyData() {
  for (const key of Object.values(LEGACY_STORAGE_KEYS)) {
    localStorage.removeItem(key)
  }
  localStorage.removeItem(MIGRATION_STATUS_KEY)
}

function readLocalSettings() {
  const { value } = readJson(LOCAL_PREFERENCE_KEYS.settings)
  return isObject(value) ? value : null
}

export async function buildBackup() {
  // A rota de manutenção exporta todas as entidades, incluindo ocorrências.
  const snapshot = await apiClient.get('/maintenance/export', MAINTENANCE_OPTIONS)

  return {
    ...snapshot,
    source: 'backend',
    settings: readLocalSettings(),
    hideValues: localStorage.getItem(LOCAL_PREFERENCE_KEYS.hideValues)
  }
}

export function parseBackup(raw) {
  if (isObject(raw)) return raw
  if (typeof raw !== 'string') throw new Error('Backup inválido: conteúdo não reconhecido.')
  try {
    const parsed = JSON.parse(raw)
    if (!isObject(parsed)) throw new Error('Backup inválido: o arquivo deve conter um objeto.')
    return parsed
  } catch (error) {
    if (error.message.startsWith('Backup inválido')) throw error
    throw new Error('Backup inválido: não foi possível interpretar o JSON.')
  }
}

export function previewBackupImport(raw) {
  const backup = parseBackup(raw)
  const source = backup.data ?? backup
  return {
    backup,
    preview: buildMigrationPayload(source)
  }
}

export async function importBackup(raw, { mode = 'merge', confirmation = '' } = {}) {
  const { backup, preview } = previewBackupImport(raw)

  if (preview.hasErrors) {
    return { ...preview, imported: false }
  }

  if (mode === 'replace' && confirmation !== 'SUBSTITUIR') {
    throw new Error('Para substituir todos os dados confirme digitando SUBSTITUIR.')
  }

  if (mode === 'replace' && preview.total === 0) {
    throw new Error('Backup vazio: a substituição apagaria todos os dados sem importar nada.')
  }

  const report = await apiClient.post('/maintenance/import', {
    mode,
    confirmation,
    data: preview.data
  }, MAINTENANCE_OPTIONS)

  // Preferências de interface continuam locais e só são aplicadas após sucesso.
  if (isObject(backup.settings)) {
    localStorage.setItem(LOCAL_PREFERENCE_KEYS.settings, JSON.stringify(backup.settings))
  }
  if (backup.hideValues === 'true' || backup.hideValues === 'false') {
    localStorage.setItem(LOCAL_PREFERENCE_KEYS.hideValues, backup.hideValues)
  }

  return { ...preview, imported: true, report }
}

export async function resetServerData() {
  return apiClient.post('/maintenance/reset', { confirmation: 'APAGAR' }, MAINTENANCE_OPTIONS)
}
