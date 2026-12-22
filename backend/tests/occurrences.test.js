import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../src/lib/prisma.js'
import { formatDateOnly } from '../src/lib/dates.js'
import * as categoryService from '../src/services/categoryService.js'
import * as recurringBillService from '../src/services/recurringBillService.js'
import {
  importSnapshot,
  validateImportPayload
} from '../src/services/maintenanceService.js'
import { cleanupCategory, cleanupRecurringBill, unique } from './helpers.js'

after(async () => {
  await prisma.$disconnect()
})

async function createBill(categoryId, overrides = {}) {
  return recurringBillService.createRecurringBill({
    description: unique('Conta'),
    amount: 100,
    amountMode: 'variable',
    categoryId,
    dueDay: 10,
    frequency: 'monthly',
    startDate: '2026-01-10',
    ...overrides
  })
}

async function getOccurrence(billId, date) {
  return prisma.recurringBillOccurrence.findUnique({
    where: {
      recurringBillId_dueDate: {
        recurringBillId: billId,
        dueDate: new Date(`${date}T00:00:00.000Z`)
      }
    }
  })
}

test('pagar cria ocorrência paga vinculada à transação e não duplica', async () => {
  const category = await categoryService.createCategory({ name: unique('Occ'), type: 'expense' })
  let bill

  try {
    bill = await createBill(category.id)
    const result = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')
    const occurrence = await getOccurrence(bill.id, '2026-12-10')

    assert.equal(occurrence.isPaid, true)
    assert.ok(occurrence.paidAt instanceof Date)
    assert.equal(occurrence.transactionId, result.transaction.id)
    assert.equal(Number(occurrence.amount), 100)

    const again = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')
    assert.equal(again.alreadyPaid, true)
    assert.equal(await prisma.transaction.count({ where: { recurringBillId: bill.id } }), 1)
    assert.equal(await prisma.recurringBillOccurrence.count({ where: { recurringBillId: bill.id } }), 1)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('alterar valor da ocorrência paga atualiza ocorrência e despesa vinculada', async () => {
  const category = await categoryService.createCategory({ name: unique('OccValor'), type: 'expense' })
  let bill

  try {
    bill = await createBill(category.id)
    const paid = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')
    const result = await recurringBillService.setOccurrenceAmount(bill.id, '2026-12-10', 275.5)

    assert.equal(result.transactionUpdated, true)
    assert.equal(Number((await getOccurrence(bill.id, '2026-12-10')).amount), 275.5)
    assert.equal(
      Number((await prisma.transaction.findUnique({ where: { id: paid.transaction.id } })).amount),
      275.5
    )
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('desmarcar preserva a ocorrência (histórico) e remove apenas a despesa', async () => {
  const category = await categoryService.createCategory({ name: unique('OccUnpaid'), type: 'expense' })
  let bill

  try {
    bill = await createBill(category.id)
    await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')
    const result = await recurringBillService.markOccurrenceUnpaid(bill.id, '2026-12-10')
    const occurrence = await getOccurrence(bill.id, '2026-12-10')

    assert.equal(result.removed, true)
    assert.ok(occurrence, 'registro da ocorrência deve permanecer')
    assert.equal(occurrence.isPaid, false)
    assert.equal(occurrence.paidAt, null)
    assert.equal(occurrence.transactionId, null)
    assert.equal(Number(occurrence.amount), 100)
    assert.equal(await prisma.transaction.count({ where: { recurringBillId: bill.id } }), 0)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('excluir a conta remove ocorrências mas preserva movimentações históricas', async () => {
  const category = await categoryService.createCategory({ name: unique('OccDelete'), type: 'expense' })
  const bill = await createBill(category.id)
  const paid = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')

  try {
    await recurringBillService.deleteRecurringBill(bill.id)

    assert.equal(await prisma.recurringBillOccurrence.count({ where: { recurringBillId: bill.id } }), 0)
    const historical = await prisma.transaction.findUnique({ where: { id: paid.transaction.id } })
    assert.ok(historical)
    assert.equal(historical.recurringBillId, null)
    assert.equal(historical.recurringOccurrenceDate, null)
  } finally {
    await prisma.transaction.deleteMany({ where: { id: paid.transaction.id } })
    await cleanupCategory(category.id)
  }
})

test('unicidade impede duas ocorrências para a mesma conta e data', async () => {
  const category = await categoryService.createCategory({ name: unique('OccUnique'), type: 'expense' })
  let bill

  try {
    bill = await createBill(category.id)
    const data = {
      recurringBillId: bill.id,
      dueDate: new Date('2026-12-10T00:00:00.000Z'),
      amount: 100
    }

    await prisma.recurringBillOccurrence.create({ data })
    await assert.rejects(
      prisma.recurringBillOccurrence.create({ data }),
      error => error.code === 'P2002'
    )
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('importação materializa os campos JSON legados em ocorrências', async () => {
  const suffix = unique('occ-import').replace(/[^a-z0-9-]/gi, '').slice(0, 30)
  const billId = `occ-bill-${suffix}`

  try {
    await importSnapshot(validateImportPayload({
      data: {
        recurringBills: [{
          id: billId,
          description: `Conta ${suffix}`,
          amount: 50,
          dueDay: 5,
          frequency: 'monthly',
          startDate: '2026-01-05',
          paidOccurrences: ['2026-02-05'],
          occurrenceAmounts: { '2026-02-05': 55, '2026-03-05': 60 }
        }]
      }
    }))

    const occurrences = await prisma.recurringBillOccurrence.findMany({
      where: { recurringBillId: billId },
      orderBy: { dueDate: 'asc' }
    })

    assert.deepEqual(
      occurrences.map(occurrence => [
        formatDateOnly(occurrence.dueDate),
        Number(occurrence.amount),
        occurrence.isPaid
      ]),
      [['2026-02-05', 55, true], ['2026-03-05', 60, false]]
    )
  } finally {
    await prisma.recurringBillOccurrence.deleteMany({ where: { recurringBillId: billId } })
    await prisma.recurringBill.deleteMany({ where: { id: billId } })
  }
})
