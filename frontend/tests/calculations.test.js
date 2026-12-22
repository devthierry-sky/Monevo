import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getBalance,
  getBudgetProgress,
  getExpensesByCategory,
  getGoalProgress,
  getTotalByType
} from '../src/services/calculations.js'

const transactions = [
  { id: 't1', type: 'income', amount: 5000, categoryId: 'c1' },
  { id: 't2', type: 'expense', amount: 2000, categoryId: 'c2' },
  { id: 't3', type: 'expense', amount: 500, categoryId: 'c2' },
  { id: 't4', type: 'investment', amount: 900, categoryId: 'c3' }
]

test('totais por tipo e saldo', () => {
  assert.equal(getTotalByType(transactions, 'income'), 5000)
  assert.equal(getTotalByType(transactions, 'expense'), 2500)
  assert.equal(getBalance(transactions), 2500)
})

test('despesas por categoria são agrupadas e ordenadas', () => {
  const categories = [
    { id: 'c2', name: 'Moradia', color: '#f85149' },
    { id: 'c1', name: 'Salário', color: '#3fb950' }
  ]

  const result = getExpensesByCategory(transactions, categories)

  assert.deepEqual(result.map(item => [item.name, item.total]), [['Moradia', 2500]])
})

test('progresso de orçamento calcula gasto, restante e status', () => {
  const budgets = [
    { id: 'b1', categoryId: 'c2', limit: 2000 },
    { id: 'b2', categoryId: 'c9', limit: 1000 }
  ]
  const categories = [{ id: 'c2', name: 'Moradia' }]

  const result = getBudgetProgress(budgets, transactions, categories)

  assert.equal(result[0].categoryName, 'Moradia')
  assert.equal(result[0].spent, 2500)
  assert.equal(result[0].remaining, -500)
  assert.equal(result[0].percentage, 125)
  assert.equal(result[0].status, 'danger')
  assert.equal(result[1].categoryName, 'Categoria desconhecida')
  assert.equal(result[1].status, 'normal')
})

test('progresso de meta marca conclusão', () => {
  const result = getGoalProgress([
    { id: 'g1', targetAmount: 1000, currentAmount: 1000 },
    { id: 'g2', targetAmount: 1000, currentAmount: 250 }
  ])

  assert.equal(result[0].percentage, 100)
  assert.equal(result[0].isCompleted, true)
  assert.equal(result[1].percentage, 25)
  assert.equal(result[1].isCompleted, false)
})

test('orçamento sem categoria não absorve despesas sem categoria', () => {
  const result = getBudgetProgress(
    [{ id: 'b1', categoryId: null, limit: 1000 }],
    [{ id: 't1', type: 'expense', amount: 500, categoryId: null }],
    []
  )

  assert.equal(result[0].spent, 0)
  assert.equal(result[0].categoryName, 'Sem categoria')
})

test('agregação em centavos evita resíduo de ponto flutuante', () => {
  assert.equal(getTotalByType([
    { type: 'expense', amount: 0.1 },
    { type: 'expense', amount: 0.2 }
  ], 'expense'), 0.3)

  const result = getBudgetProgress(
    [{ id: 'b1', categoryId: 'c1', limit: 0.3 }],
    [
      { id: 't1', type: 'expense', amount: 0.1, categoryId: 'c1' },
      { id: 't2', type: 'expense', amount: 0.2, categoryId: 'c1' }
    ],
    [{ id: 'c1', name: 'Categoria' }]
  )

  assert.equal(result[0].spent, 0.3)
  assert.equal(result[0].percentage, 100)
  assert.equal(result[0].status, 'danger')
})
