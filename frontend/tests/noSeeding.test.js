import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'
import { installFetchMock } from './helpers/mockApi.js'

installMemoryStorage()
const { dataService } = await import('../src/services/dataService.js')

installFetchMock(() => [])

test('importar o serviço não cria categorias', () => {
  assert.equal(localStorage.getItem('monevo_categories'), null)
})

test('importar o serviço não cria nenhum registro financeiro local', () => {
  for (const key of [
    'monevo_transactions',
    'monevo_budgets',
    'monevo_goals',
    'monevo_investments',
    'monevo_recurring_bills'
  ]) {
    assert.equal(localStorage.getItem(key), null, `${key} não deve ser criada automaticamente`)
  }
})

test('as listas do serviço começam vazias quando a API responde vazio', async () => {
  assert.deepEqual(await dataService.transactions.getAll(), [])
  assert.deepEqual(await dataService.categories.getAll(), [])
  assert.deepEqual(await dataService.budgets.getAll(), [])
  assert.deepEqual(await dataService.goals.getAll(), [])
  assert.deepEqual(await dataService.investments.getAll(), [])
  assert.deepEqual(await dataService.recurringBills.getAll(), [])
})
