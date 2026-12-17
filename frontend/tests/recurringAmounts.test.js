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
