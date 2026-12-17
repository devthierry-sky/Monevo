import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
await import('../src/services/dataService.js')

test('importar o serviço não cria categorias', () => {
  assert.equal(localStorage.getItem('monevo_categories'), null)
})

test('importar o serviço não cria nenhum registro financeiro', () => {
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

test('as listas do serviço começam vazias, sem dados de demonstração', async () => {
  const { dataService } = await import('../src/services/dataService.js')
  assert.deepEqual(dataService.transactions.getAll(), [])
  assert.deepEqual(dataService.categories.getAll(), [])
  assert.deepEqual(dataService.budgets.getAll(), [])
  assert.deepEqual(dataService.goals.getAll(), [])
  assert.deepEqual(dataService.investments.getAll(), [])
  assert.deepEqual(dataService.recurringBills.getAll(), [])
})
