import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installFetchMock, jsonResponse } from './helpers/mockApi.js'

const { dataService } = await import('../src/services/dataService.js')

let calls
let handler

beforeEach(() => {
  handler = () => []
  calls = installFetchMock(call => handler(call))
})

test('setOccurrenceAmount chama PUT com data e valor no contrato do backend', async () => {
  handler = call => (call.method === 'PUT'
    ? { message: 'Valor da ocorrência atualizado.', amount: 310, transactionUpdated: true }
    : [])

  const result = await dataService.recurringBills.setOccurrenceAmount('bill-1', '2026-12-10', 310)

  assert.equal(result.transactionUpdated, true)
  const put = calls.find(c => c.method === 'PUT')
  assert.ok(put.url.endsWith('/recurring-bills/bill-1/occurrences/2026-12-10/amount'))
  assert.deepEqual(put.body, { amount: 310 })
})

test('toggleOccurrencePaid usa PATCH ao pagar e DELETE ao desmarcar', async () => {
  handler = call => {
    if (call.method === 'PATCH') return { created: true, transaction: { id: 'tx-1' } }
    if (call.method === 'DELETE') return { removed: true }
    return []
  }

  const paid = await dataService.recurringBills.toggleOccurrencePaid('bill-1', '2026-12-10', true)
  const unpaid = await dataService.recurringBills.toggleOccurrencePaid('bill-1', '2026-12-10', false)

  assert.equal(paid.created, true)
  assert.equal(unpaid.removed, true)

  const patch = calls.find(c => c.method === 'PATCH')
  const del = calls.find(c => c.method === 'DELETE')
  assert.ok(patch.url.endsWith('/recurring-bills/bill-1/occurrences/2026-12-10/payment'))
  assert.ok(del.url.endsWith('/recurring-bills/bill-1/occurrences/2026-12-10/payment'))
})

test('erro de conta fixa chega com a mensagem do backend', async () => {
  handler = () => jsonResponse(
    { error: 'Somente contas com valor variável permitem alterar o valor de uma ocorrência.' },
    400
  )

  await assert.rejects(
    dataService.recurringBills.setOccurrenceAmount('bill-1', '2026-12-10', 99),
    error => error.status === 400 && /valor variável/.test(error.message)
  )
})

test('update de conta recorrente mescla o registro atual e envia o contrato completo', async () => {
  const current = {
    id: 'bill-1',
    description: 'Internet',
    amount: 100,
    amountMode: 'variable',
    categoryId: 'cat-1',
    dueDay: 5,
    frequency: 'monthly',
    startDate: '2026-01-05',
    endDate: null,
    paidOccurrences: ['2026-12-05'],
    occurrenceAmounts: { '2026-12-05': 120 },
    legacyStatusMigrated: true
  }

  handler = call => {
    if (call.method === 'GET') return current
    if (call.method === 'PUT') return { ...current, ...call.body, amount: Number(call.body.amount) }
    return []
  }

  const updated = await dataService.recurringBills.update('bill-1', { amount: 150 })

  assert.equal(updated.amount, 150)
  assert.equal(updated.description, 'Internet')
  const put = calls.find(c => c.method === 'PUT')
  assert.deepEqual(put.body, {
    description: 'Internet',
    amount: 150,
    amountMode: 'variable',
    categoryId: 'cat-1',
    dueDay: 5,
    frequency: 'monthly',
    startDate: '2026-01-05',
    endDate: null,
    legacyStatusMigrated: true
  })
})
