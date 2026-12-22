import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'
import { installFetchMock } from './helpers/mockApi.js'

installMemoryStorage()

const {
  readLegacyData,
  previewLocalMigration,
  migrateLocalData,
  hasLegacyData,
  LEGACY_STORAGE_KEYS,
  MIGRATION_STATUS_KEY
} = await import('../src/services/backupService.js')

const seed = (key, value) => localStorage.setItem(key, JSON.stringify(value))

function seedLegacyData() {
  seed(LEGACY_STORAGE_KEYS.categories, [
    { id: 'cat-1', name: 'Moradia', type: 'expense', icon: 'Home', color: '#f85149' }
  ])
  seed(LEGACY_STORAGE_KEYS.transactions, [
    {
      id: 't1', description: 'Aluguel', amount: 1000, type: 'expense',
      date: '2026-12-01', categoryId: 'cat-1'
    }
  ])
  seed(LEGACY_STORAGE_KEYS.recurringBills, [
    {
      id: 'r1', description: 'Internet', amount: 80, dueDay: 5,
      dueDate: '2026-01-05', frequency: 'monthly', categoryId: 'cat-1'
    }
  ])
  seed(LEGACY_STORAGE_KEYS.budgets, [
    { id: 'b1', monthYear: '2026-12', categoryId: 'cat-1', limit: 300 }
  ])
  seed(LEGACY_STORAGE_KEYS.goals, [
    {
      id: 'g1', name: 'Reserva', targetAmount: 1000, currentAmount: 10,
      deadline: '2026-12-31', categoryId: 'cat-1'
    }
  ])
  seed(LEGACY_STORAGE_KEYS.investments, [
    { id: 'i1', name: 'CDB', type: 'Renda Fixa', amount: 500, date: '2026-12-01' }
  ])
}

beforeEach(() => localStorage.clear())

test('lê todas as chaves financeiras conhecidas', () => {
  seedLegacyData()
  const legacy = readLegacyData()

  assert.equal(legacy.total, 6)
  assert.deepEqual(legacy.issues, [])
  assert.equal(hasLegacyData(), true)
})

test('chave com JSON inválido vira erro acionável, sem exceção', () => {
  localStorage.setItem(LEGACY_STORAGE_KEYS.transactions, '{quebrado')
  const legacy = readLegacyData()

  assert.equal(legacy.issues.length, 1)
  assert.equal(legacy.issues[0].level, 'error')
  assert.match(legacy.issues[0].message, /JSON válido/)
})

test('payload preserva IDs, relacionamentos e normaliza conta legada', () => {
  seedLegacyData()
  const preview = previewLocalMigration()

  assert.equal(preview.hasErrors, false)
  assert.deepEqual(preview.counts, {
    categories: 1,
    investments: 1,
    recurringBills: 1,
    transactions: 1,
    budgets: 1,
    goals: 1,
    recurringBillOccurrences: 0
  })
  assert.equal(preview.data.transactions[0].categoryId, 'cat-1')
  assert.equal(preview.data.budgets[0].categoryId, 'cat-1')
  assert.equal(preview.data.recurringBills[0].startDate, '2026-01-05')
  assert.equal(preview.data.recurringBills[0].id, 'r1')
})

test('dados inválidos bloqueiam a migração com mensagens por registro', () => {
  seed(LEGACY_STORAGE_KEYS.transactions, [
    { id: 't1', description: '', amount: -1, type: 'x', date: '2026-13-40' }
  ])

  const preview = previewLocalMigration()
  assert.equal(preview.hasErrors, true)
  assert.ok(preview.issues.length >= 4)
  assert.ok(preview.issues.every(issue => issue.entity === 'transactions'))
})

test('migra via /maintenance/import, reconcilia e mantém a cópia local', async () => {
  seedLegacyData()

  const calls = installFetchMock(call => {
    if (call.url.endsWith('/maintenance/import')) {
      return { mode: 'merge', transactions: { created: 1 }, warnings: [] }
    }
    if (call.url.endsWith('/maintenance/export')) {
      return {
        categories: [{ id: 'cat-1', name: 'Moradia', type: 'expense' }],
        investments: [{ id: 'i1', name: 'CDB', type: 'Renda Fixa' }],
        recurringBills: [{ id: 'r1', description: 'Internet', startDate: '2026-01-05', frequency: 'monthly', dueDay: 5 }],
        recurringBillOccurrences: [],
        transactions: [{ id: 't1' }],
        budgets: [{ id: 'b1', monthYear: '2026-12', categoryId: 'cat-1' }],
        goals: [{ id: 'g1', name: 'Reserva', deadline: '2026-12-31' }]
      }
    }
    return []
  })

  const result = await migrateLocalData()

  assert.equal(result.imported, true)
  assert.equal(result.reconciliation.categories.found, 1)
  assert.equal(result.reconciliation.transactions.found, 1)
  assert.equal(result.reconciliation.recurringBills.found, 1)

  const importCall = calls.find(call => call.url.endsWith('/maintenance/import'))
  assert.equal(importCall.method, 'POST')
  assert.equal(importCall.body.mode, 'merge')
  assert.equal(importCall.body.data.transactions[0].categoryId, 'cat-1')

  // A cópia local permanece intacta após a migração.
  assert.equal(hasLegacyData(), true)
  assert.ok(localStorage.getItem(MIGRATION_STATUS_KEY))
})

test('segunda migração envia exatamente o mesmo payload (idempotência do cliente)', async () => {
  seedLegacyData()
  const payloads = []

  installFetchMock(call => {
    if (call.url.endsWith('/maintenance/import')) {
      payloads.push(call.body)
      return { mode: 'merge' }
    }
    if (call.url.endsWith('/maintenance/export')) {
      return {
        categories: [],
        investments: [],
        recurringBills: [],
        recurringBillOccurrences: [],
        transactions: [],
        budgets: [],
        goals: []
      }
    }
    return []
  })

  await migrateLocalData()
  await migrateLocalData()

  assert.equal(payloads.length, 2)
  assert.deepEqual(payloads[0], payloads[1])
})

test('dados inválidos bloqueiam a migração antes de qualquer POST', async () => {
  seed(LEGACY_STORAGE_KEYS.transactions, [
    { id: 't1', description: '', amount: -1, type: 'x', date: '2026-13-40' }
  ])
  const calls = installFetchMock(() => [])

  const result = await migrateLocalData()

  assert.equal(result.imported, false)
  assert.equal(result.hasErrors, true)
  assert.equal(calls.length, 0)
})

test('falha de reconciliação não desfaz a migração nem perde o status', async () => {
  seedLegacyData()

  installFetchMock(call => {
    if (call.url.endsWith('/maintenance/import')) return { mode: 'merge' }
    return { error: 'boom', status: 500 }
  })

  const result = await migrateLocalData()

  assert.equal(result.imported, true)
  assert.match(result.reconciliationError, /boom|reconciliar/i)
  assert.ok(localStorage.getItem(MIGRATION_STATUS_KEY))
  assert.equal(hasLegacyData(), true)
})
