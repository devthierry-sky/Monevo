import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addRecurringPeriod,
  generateBillOccurrences,
  getNextOccurrenceForBill,
  getUpcomingOccurrences,
  normalizeRecurringBill,
  toDateOnlyString
} from '../src/services/recurringOccurrences.js'

function createBill(overrides = {}) {
  return {
    id: 'bill-1',
    description: 'Aluguel',
    amount: 1200,
    amountMode: 'fixed',
    categoryId: 'cat-home',
    dueDay: 10,
    frequency: 'monthly',
    startDate: '2026-01-10',
    endDate: null,
    paidOccurrences: [],
    occurrenceAmounts: {},
    legacyStatusMigrated: true,
    ...overrides
  }
}

const dates = occurrences => occurrences.map(item => item.dueDate)

test('mensal gera uma ocorrência por mês dentro do período', () => {
  const occurrences = generateBillOccurrences(
    createBill(),
    '2026-01-01',
    '2026-03-31'
  )

  assert.deepEqual(dates(occurrences), ['2026-01-10', '2026-02-10', '2026-03-10'])
  assert.ok(occurrences.every(item => item.status === 'pending'))
})

test('respeita data final e não gera depois dela', () => {
  const occurrences = generateBillOccurrences(
    createBill({ endDate: '2026-02-28' }),
    '2026-01-01',
    '2026-12-31'
  )

  assert.deepEqual(dates(occurrences), ['2026-01-10', '2026-02-10'])
})

test('todas as frequências suportadas avançam como esperado', () => {
  const weekly = generateBillOccurrences(
    createBill({ frequency: 'weekly', startDate: '2026-01-01', dueDay: 1 }),
    '2026-01-01',
    '2026-01-31'
  )
  assert.deepEqual(dates(weekly), ['2026-01-01', '2026-01-08', '2026-01-15', '2026-01-22', '2026-01-29'])

  const biweekly = generateBillOccurrences(
    createBill({ frequency: 'biweekly', startDate: '2026-01-01', dueDay: 1 }),
    '2026-01-01',
    '2026-02-15'
  )
  assert.deepEqual(dates(biweekly), ['2026-01-01', '2026-01-15', '2026-01-29', '2026-02-12'])

  const quarterly = generateBillOccurrences(
    createBill({ frequency: 'quarterly', startDate: '2026-01-10' }),
    '2026-01-01',
    '2026-12-31'
  )
  assert.deepEqual(dates(quarterly), ['2026-01-10', '2026-04-10', '2026-07-10', '2026-10-10'])

  const semiannual = generateBillOccurrences(
    createBill({ frequency: 'semiannual', startDate: '2026-01-10' }),
    '2026-01-01',
    '2026-12-31'
  )
  assert.deepEqual(dates(semiannual), ['2026-01-10', '2026-07-10'])

  const yearly = generateBillOccurrences(
    createBill({ frequency: 'yearly', startDate: '2026-01-10' }),
    '2026-01-01',
    '2027-12-31'
  )
  assert.deepEqual(dates(yearly), ['2026-01-10', '2027-01-10'])
})

test('dia 31 é ajustado para o último dia em meses menores', () => {
  const occurrences = generateBillOccurrences(
    createBill({ dueDay: 31, startDate: '2026-01-31' }),
    '2026-01-01',
    '2026-03-31'
  )

  assert.deepEqual(dates(occurrences), ['2026-01-31', '2026-02-28', '2026-03-31'])
})

test('ocorrência paga usa o valor da despesa vinculada', () => {
  const bill = createBill({
    paidOccurrences: ['2026-02-10'],
    occurrenceAmounts: { '2026-02-10': 1300 }
  })
  const transactions = [
    { id: 'tx-1', recurringBillId: 'bill-1', recurringOccurrenceDate: '2026-02-10', amount: 1250 }
  ]

  const occurrences = generateBillOccurrences(bill, '2026-02-01', '2026-02-28', transactions)

  assert.equal(occurrences[0].status, 'paid')
  assert.equal(occurrences[0].amount, 1250)
})

test('override de valor da ocorrência prevalece quando não há despesa vinculada', () => {
  const bill = createBill({ amountMode: 'variable', occurrenceAmounts: { '2026-02-10': 750 } })
  const occurrences = generateBillOccurrences(bill, '2026-02-01', '2026-02-28')

  assert.equal(occurrences[0].amount, 750)
})

test('próxima ocorrência parte da data de referência', () => {
  const next = getNextOccurrenceForBill(createBill(), [], '2026-02-01')
  assert.equal(next.dueDate, '2026-02-10')
})

test('próximos vencimentos são ordenados e únicos', () => {
  const bills = [
    createBill({ id: 'a', description: 'A', dueDay: 20, startDate: '2026-01-20' }),
    createBill({ id: 'b', description: 'B', dueDay: 5, startDate: '2026-01-05' })
  ]

  const upcoming = getUpcomingOccurrences(bills, [], 30, '2026-02-01')

  assert.deepEqual(
    upcoming.map(item => `${item.description}:${item.dueDate}`),
    ['B:2026-02-05', 'A:2026-02-20']
  )
})

test('normaliza conta legada preenchendo datas e migrando status pago', () => {  const legacy = normalizeRecurringBill({
    id: 'legacy',
    description: 'Água',
    amount: 80,
    dueDay: 5,
    dueDate: '2026-01-05',
    frequency: 'monthly',
    status: 'paid'
  })

  assert.equal(legacy.startDate, '2026-01-05')
  assert.equal(legacy.amountMode, 'fixed')
  assert.deepEqual(legacy.occurrenceAmounts, {})
  assert.equal(legacy.paidOccurrences.length, 1)
  assert.equal(legacy.legacyStatusMigrated, true)
})

test('ocorrências relacionais prevalecem sobre os campos JSON legados', () => {
  const bill = normalizeRecurringBill({
    id: 'b1',
    description: 'Internet',
    amount: 100,
    dueDay: 10,
    frequency: 'monthly',
    startDate: '2026-01-10',
    paidOccurrences: ['2026-01-10'],
    occurrenceAmounts: { '2026-01-10': 999 },
    occurrences: [
      { id: 'o1', dueDate: '2026-01-10', amount: 150, isPaid: true },
      { id: 'o2', dueDate: '2026-02-10', amount: 120, isPaid: false }
    ]
  })

  assert.deepEqual(bill.paidOccurrences, ['2026-01-10'])
  assert.deepEqual(bill.occurrenceAmounts, {
    '2026-01-10': 150,
    '2026-02-10': 120
  })
})

test('addRecurringPeriod avança dias ou meses conforme a frequência', () => {
  assert.equal(
    toDateOnlyString(addRecurringPeriod('2026-01-01', 'weekly')),
    '2026-01-08'
  )
  assert.equal(
    toDateOnlyString(addRecurringPeriod('2026-01-31', 'monthly', 31)),
    '2026-02-28'
  )
})

test('mensal atravessa a virada do ano sem deslocar o dia', () => {
  const occurrences = generateBillOccurrences(
    createBill({ dueDay: 31, startDate: '2025-12-31' }),
    '2025-12-01',
    '2026-03-31'
  )

  assert.deepEqual(
    dates(occurrences),
    ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31']
  )
})

test('anual preserva 29/02 em ano bissexto e ajusta nos demais', () => {
  const occurrences = generateBillOccurrences(
    createBill({ frequency: 'yearly', startDate: '2024-02-29', dueDay: 29 }),
    '2024-01-01',
    '2028-12-31'
  )

  assert.deepEqual(
    dates(occurrences),
    ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']
  )
})

test('toDateOnlyString usa a data literal de strings ISO (política documentada)', () => {
  assert.equal(toDateOnlyString('2026-01-01T02:30:00.000Z'), '2026-01-01')
  assert.equal(toDateOnlyString('2025-12-31T23:30:00-03:00'), '2025-12-31')
  assert.equal(toDateOnlyString('2026-13-40'), null)
})
