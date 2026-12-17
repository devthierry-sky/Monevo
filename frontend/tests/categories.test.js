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
