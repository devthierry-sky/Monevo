import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'
import { installFetchMock } from './helpers/mockApi.js'

installMemoryStorage()

const {
  buildBackup,
  importBackup,
  resetServerData
} = await import('../src/services/backupService.js')

const SETTINGS_KEY = 'monevo_settings'
const validBackup = () => ({
  version: 1,
  categories: [{ id: 'cat-1', name: 'Moradia', type: 'expense', icon: 'Home' }],
  transactions: [],
  budgets: [],
  goals: [],
  investments: [],
  recurringBills: []
})

beforeEach(() => localStorage.clear())

test('restauração exige confirmação antes de chamar a API', async () => {
  const calls = installFetchMock(() => ({}))

  await assert.rejects(
    importBackup(validBackup(), { mode: 'replace' }),
    /SUBSTITUIR/
  )

  assert.equal(calls.length, 0)
})

test('backup vazio não pode substituir todos os dados', async () => {
  const calls = installFetchMock(() => ({}))

  await assert.rejects(
    importBackup({ version: 1 }, { mode: 'replace', confirmation: 'SUBSTITUIR' }),
    /vazio/i
  )

  assert.equal(calls.length, 0)
})

test('backup com dados inválidos não dispara requisição', async () => {
  const calls = installFetchMock(() => ({}))

  const result = await importBackup({
    ...validBackup(),
    transactions: [{ id: 't1', description: '', amount: -1, type: 'x', date: '2026-13-40' }]
  }, { mode: 'merge' })

  assert.equal(result.imported, false)
  assert.equal(result.hasErrors, true)
  assert.equal(calls.length, 0)
})

test('preferências locais só mudam depois do sucesso no servidor', async () => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'antigo' }))
  installFetchMock(() => ({ error: 'falhou', status: 500 }))

  await assert.rejects(
    importBackup({ ...validBackup(), settings: { theme: 'novo' } }, { mode: 'merge' })
  )

  assert.deepEqual(
    JSON.parse(localStorage.getItem(SETTINGS_KEY)),
    { theme: 'antigo' }
  )
})

test('merge envia header administrativo e aplica settings após sucesso', async () => {
  const calls = installFetchMock(call =>
    call.url.endsWith('/maintenance/import') ? { mode: 'merge' } : {}
  )

  const result = await importBackup(
    { ...validBackup(), settings: { theme: 'novo' } },
    { mode: 'merge' }
  )

  assert.equal(result.imported, true)
  const post = calls.find(call => call.method === 'POST')
  assert.ok(post.url.endsWith('/maintenance/import'))
  assert.equal(post.headers['X-Monevo-Admin'], 'true')
  assert.equal(post.body.mode, 'merge')
  assert.deepEqual(
    JSON.parse(localStorage.getItem(SETTINGS_KEY)),
    { theme: 'novo' }
  )
})

test('reset envia confirmação e header administrativo', async () => {
  const calls = installFetchMock(() => ({ message: 'ok' }))

  await resetServerData()

  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'POST')
  assert.ok(calls[0].url.endsWith('/maintenance/reset'))
  assert.deepEqual(calls[0].body, { confirmation: 'APAGAR' })
  assert.equal(calls[0].headers['X-Monevo-Admin'], 'true')
})

test('buildBackup usa a exportação do servidor e anexa as preferências locais', async () => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ monthlyLimit: 1500 }))
  const calls = installFetchMock(call => {
    if (call.url.endsWith('/maintenance/export')) {
      return {
        version: 1,
        transactions: [{ id: 't1' }],
        categories: [{ id: 'c1' }],
        budgets: [],
        goals: [],
        investments: [],
        recurringBills: [],
        recurringBillOccurrences: [{ id: 'o1' }]
      }
    }
    return {}
  })

  const backup = await buildBackup()

  assert.deepEqual(backup.transactions, [{ id: 't1' }])
  assert.deepEqual(backup.categories, [{ id: 'c1' }])
  assert.deepEqual(backup.recurringBillOccurrences, [{ id: 'o1' }])
  assert.deepEqual(backup.settings, { monthlyLimit: 1500 })
  assert.equal(calls[0].headers['X-Monevo-Admin'], 'true')
})
