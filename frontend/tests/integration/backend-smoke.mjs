/**
 * Smoke test de integração frontend-service -> backend real.
 * Requer a API rodando em http://localhost:3001 e usa apenas registros
 * descartáveis (prefixo "smoke-"), removidos ao final.
 *
 * Uso: node tests/integration/backend-smoke.mjs
 */
import assert from 'node:assert/strict'
import { dataService } from '../../src/services/dataService.js'

const suffix = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const created = { categories: [], transactions: [], bills: [], budgets: [], goals: [], investments: [] }

function track(kind, record) {
  if (record?.id) created[kind].push(record.id)
  return record
}

try {
  const health = await dataService.health()
  assert.equal(health.database, 'connected')

  const source = track('categories', await dataService.categories.create({
    name: `Origem ${suffix}`, type: 'expense', icon: 'Home', color: '#f85149'
  }))
  const target = track('categories', await dataService.categories.create({
    name: `Destino ${suffix}`, type: 'expense', icon: 'Wallet', color: '#f85149'
  }))

  const transaction = track('transactions', await dataService.transactions.create({
    description: `Mov ${suffix}`, amount: 42.5, type: 'expense', categoryId: source.id, date: '2026-12-21'
  }))
  assert.equal(transaction.amount, 42.5)
  assert.equal(transaction.date, '2026-12-21')

  const updated = await dataService.transactions.update(transaction.id, { amount: 43.75 })
  assert.equal(updated.amount, 43.75)
  assert.equal(updated.categoryId, source.id)

  const budget = track('budgets', await dataService.budgets.create({
    monthYear: '2026-12', categoryId: source.id, limit: 100
  }))
  const targetBudget = track('budgets', await dataService.budgets.create({
    monthYear: '2026-12', categoryId: target.id, limit: 200
  }))

  const updatedBudget = await dataService.budgets.update(budget.id, { limit: 150 })
  assert.equal(updatedBudget.limit, 150)

  const goal = track('goals', await dataService.goals.create({
    name: `Meta ${suffix}`, targetAmount: 1000, currentAmount: 10,
    deadline: '2026-12-31', categoryId: source.id
  }))
  const updatedGoal = await dataService.goals.update(goal.id, { currentAmount: 50 })
  assert.equal(updatedGoal.currentAmount, 50)

  const income = track('transactions', await dataService.transactions.create({
    description: `Receita ${suffix}`, amount: 300, type: 'income', date: '2026-12-21'
  }))
  assert.equal(income.type, 'income')

  const fixedBill = track('bills', await dataService.recurringBills.create({
    description: `Fixa ${suffix}`, amount: 75, amountMode: 'fixed',
    dueDay: 6, frequency: 'monthly', startDate: '2026-01-06'
  }))
  const fixedPaid = await dataService.recurringBills.toggleOccurrencePaid(fixedBill.id, '2026-12-06', true)
  track('transactions', fixedPaid.transaction)
  await assert.rejects(
    dataService.recurringBills.setOccurrenceAmount(fixedBill.id, '2026-12-06', 80),
    error => /valor variável/.test(error.message)
  )
  await dataService.recurringBills.toggleOccurrencePaid(fixedBill.id, '2026-12-06', false)

  assert.ok(budget.id && goal.id)

  const bill = track('bills', await dataService.recurringBills.create({
    description: `Conta ${suffix}`, amount: 120, amountMode: 'variable', categoryId: source.id,
    dueDay: 10, frequency: 'monthly', startDate: '2026-01-10'
  }))
  assert.equal(bill.startDate, '2026-01-10')

  const paid = await dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(paid.created, true)
  track('transactions', paid.transaction)

  const paidAgain = await dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', true)
  assert.equal(paidAgain.alreadyPaid, true)

  const amountResult = await dataService.recurringBills.setOccurrenceAmount(bill.id, '2026-12-10', 150)
  assert.equal(amountResult.transactionUpdated, true)

  const unpaid = await dataService.recurringBills.toggleOccurrencePaid(bill.id, '2026-12-10', false)
  assert.equal(unpaid.removed, true)

  const billAfter = await dataService.recurringBills.getById(bill.id)
  assert.equal(billAfter.occurrences.length, 1)
  assert.equal(billAfter.occurrences[0].isPaid, false)

  const investment = track('investments', await dataService.investments.create({
    name: `CDB ${suffix}`, type: 'Renda Fixa', institution: 'Banco',
    amount: 500, date: '2026-12-01'
  }))
  assert.equal(typeof investment.amount, 'number')
  assert.equal(investment.date, '2026-12-01')

  const updatedInvestment = await dataService.investments.update(investment.id, {
    institution: 'Banco atualizado'
  })
  assert.equal(updatedInvestment.institution, 'Banco atualizado')

  const contribution = track('transactions', await dataService.transactions.create({
    description: `Aporte ${suffix}`, amount: 50, type: 'investment',
    date: '2026-12-21', investmentId: investment.id
  }))
  assert.equal(contribution.investmentId, investment.id)

  const reassigned = await dataService.categories.reassignAndDelete(source.id, target.id)
  created.categories = created.categories.filter(id => id !== source.id)
  assert.equal(reassigned.transactions, 1)
  assert.equal(reassigned.budgets, 1)
  assert.equal(reassigned.mergedBudgets, 1)
  assert.equal(reassigned.goals, 1)
  assert.equal(reassigned.recurringBills, 1)

  const mergedBudget = (await dataService.budgets.getByMonthYear('2026-12')).find(b => b.id === targetBudget.id)
  assert.equal(mergedBudget.limit, 350)

  // "Recarregar": os dados vêm novamente do servidor, não de memória local.
  const persisted = await dataService.transactions.getAll()
  assert.ok(persisted.some(item => item.id === contribution.id))

  console.log('Smoke test OK: contratos do dataService conferem com o backend.')
} finally {
  for (const id of created.transactions) {
    try { await dataService.transactions.delete(id) } catch { /* já removido */ }
  }
  for (const id of created.bills) {
    try { await dataService.recurringBills.delete(id) } catch { /* já removido */ }
  }
  for (const id of created.budgets) {
    try { await dataService.budgets.delete(id) } catch { /* já removido */ }
  }
  for (const id of created.goals) {
    try { await dataService.goals.delete(id) } catch { /* já removido */ }
  }
  for (const id of created.investments) {
    try { await dataService.investments.delete(id) } catch { /* já removido */ }
  }
  for (const id of created.categories) {
    try { await dataService.categories.delete(id) } catch { /* já removido */ }
  }
}
