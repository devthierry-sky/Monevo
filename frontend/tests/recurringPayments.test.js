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
