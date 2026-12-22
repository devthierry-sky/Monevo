import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../src/lib/prisma.js'
import {
  exportSnapshot,
  importSnapshot,
  resetAllData,
  validateImportPayload
} from '../src/services/maintenanceService.js'
import * as categoryService from '../src/services/categoryService.js'
import * as recurringBillService from '../src/services/recurringBillService.js'
import { cleanupCategory, cleanupRecurringBill, unique } from './helpers.js'

after(async () => {
  await prisma.$disconnect()
})

class Rollback extends Error {}

function sortById(records) {
  return [...records].sort((a, b) => String(a.id).localeCompare(String(b.id)))
}

function normalizeSnapshot(snapshot) {
  const json = JSON.parse(JSON.stringify(snapshot))
  delete json.exportedAt
  // Timestamps de auditoria são normalizados de propósito: o vínculo
  // ocorrência↔transação é reescrito na restauração e não é dado financeiro.
  return {
    ...json,
    categories: sortById(json.categories),
    investments: sortById(json.investments),
    recurringBills: sortById(json.recurringBills).map(bill => ({
      ...bill,
      paidOccurrences: [...(bill.paidOccurrences || [])].sort()
    })),
    recurringBillOccurrences: sortById(json.recurringBillOccurrences || [])
      .map(({ createdAt, updatedAt, ...occurrence }) => occurrence),
    transactions: sortById(json.transactions),
    budgets: sortById(json.budgets),
    goals: sortById(json.goals)
  }
}

async function createSentinel() {
  const category = await prisma.category.create({
    data: { name: unique('Sentinela'), type: 'expense' }
  })
  const transaction = await prisma.transaction.create({
    data: {
      description: 'Sentinela',
      amount: 10,
      type: 'expense',
      date: new Date('2026-12-01T00:00:00.000Z'),
      categoryId: category.id
    }
  })
  return { category, transaction }
}

async function removeSentinel(sentinel) {
  await prisma.transaction.deleteMany({ where: { id: sentinel.transaction.id } })
  await prisma.category.deleteMany({ where: { id: sentinel.category.id } })
}

test('replace bem-sucedido substitui tudo, preserva IDs e vínculos (transação revertida)', async () => {
  const sentinel = await createSentinel()
  const suffix = unique('replace').replace(/[^a-z0-9-]/gi, '').slice(0, 30)
  const categoryId = `replace-cat-${suffix}`
  const billId = `replace-bill-${suffix}`
  const transactionId = `replace-tx-${suffix}`
  const budgetId = `replace-budget-${suffix}`
  const goalId = `replace-goal-${suffix}`
  const investmentId = `replace-inv-${suffix}`

  try {
    await assert.rejects(
      prisma.$transaction(async tx => {
        const report = await importSnapshot(
          validateImportPayload({
            mode: 'replace',
            confirmation: 'SUBSTITUIR',
            data: {
              categories: [{ id: categoryId, name: `Nova ${suffix}`, type: 'expense' }],
              investments: [{
                id: investmentId, name: `Inv ${suffix}`, type: 'Renda Fixa',
                amount: 100, date: '2026-12-01'
              }],
              recurringBills: [{
                id: billId, description: `Conta ${suffix}`, amount: 90,
                categoryId, dueDay: 10, frequency: 'monthly',
                startDate: '2026-01-10', paidOccurrences: ['2026-12-10'],
                occurrenceAmounts: { '2026-12-10': 95 }
              }],
              transactions: [{
                id: transactionId, description: `Despesa ${suffix}`, amount: 95,
                type: 'expense', date: '2026-12-10', categoryId,
                recurringBillId: billId, recurringOccurrenceDate: '2026-12-10'
              }],
              budgets: [{ id: budgetId, monthYear: '2026-12', categoryId, limit: 500 }],
              goals: [{
                id: goalId, name: `Meta ${suffix}`, targetAmount: 1000,
                currentAmount: 10, deadline: '2026-12-31', categoryId
              }]
            }
          }),
          { client: tx }
        )

        assert.ok(report.cleared.categories >= 1)
        assert.equal(await tx.category.findUnique({ where: { id: sentinel.category.id } }), null)
        assert.equal(await tx.transaction.findUnique({ where: { id: sentinel.transaction.id } }), null)
        assert.ok(await tx.category.findUnique({ where: { id: categoryId } }))

        const stored = await tx.transaction.findUnique({ where: { id: transactionId } })
        assert.equal(stored.categoryId, categoryId)
        assert.equal(stored.recurringBillId, billId)

        throw new Rollback()
      }, { timeout: 60000 }),
      error => error instanceof Rollback
    )

    // Revertida: o banco real continua intacto e nada do payload permaneceu.
    assert.ok(await prisma.category.findUnique({ where: { id: sentinel.category.id } }))
    assert.ok(await prisma.transaction.findUnique({ where: { id: sentinel.transaction.id } }))
    assert.equal(await prisma.category.findUnique({ where: { id: categoryId } }), null)
    assert.equal(await prisma.transaction.findUnique({ where: { id: transactionId } }), null)
  } finally {
    await removeSentinel(sentinel)
  }
})

test('replace que falha após o clearAll restaura o estado anterior', async () => {
  const sentinel = await createSentinel()
  const suffix = unique('replace-fail').replace(/[^a-z0-9-]/gi, '').slice(0, 30)
  const categoryId = `replace-fail-cat-${suffix}`

  try {
    await assert.rejects(
      prisma.$transaction(async tx => {
        await importSnapshot(
          validateImportPayload({
            mode: 'replace',
            confirmation: 'SUBSTITUIR',
            data: {
              categories: [{ id: categoryId, name: `Falha ${suffix}`, type: 'expense' }],
              transactions: [
                { description: 'ok', amount: 10, type: 'expense', date: '2026-12-01' },
                { description: 'overflow', amount: 1e20, type: 'expense', date: '2026-12-02' }
              ]
            }
          }),
          { client: tx }
        )
      }, { timeout: 60000 })
    )

    assert.ok(await prisma.category.findUnique({ where: { id: sentinel.category.id } }))
    assert.ok(await prisma.transaction.findUnique({ where: { id: sentinel.transaction.id } }))
    assert.equal(await prisma.category.findUnique({ where: { id: categoryId } }), null)
  } finally {
    await removeSentinel(sentinel)
  }
})

test('reset apaga tudo dentro da transação e é revertido ao final', async () => {
  const sentinel = await createSentinel()

  try {
    await assert.rejects(
      prisma.$transaction(async tx => {
        const result = await resetAllData({ client: tx })
        assert.ok(result.categories >= 1)
        assert.equal(await tx.category.findUnique({ where: { id: sentinel.category.id } }), null)
        assert.equal(await tx.transaction.findUnique({ where: { id: sentinel.transaction.id } }), null)
        throw new Rollback()
      }, { timeout: 60000 }),
      error => error instanceof Rollback
    )

    assert.ok(await prisma.category.findUnique({ where: { id: sentinel.category.id } }))
  } finally {
    await removeSentinel(sentinel)
  }
})

test('export → replace → export é estável (round-trip)', async () => {
  await assert.rejects(
    prisma.$transaction(async tx => {
      const raw = JSON.parse(JSON.stringify(await exportSnapshot(tx)))
      const before = normalizeSnapshot(raw)

      // O import repara metadados órfãos (data de ocorrência sem conta),
      // então o esperado pós-round-trip reflete essa normalização.
      const orphanLinks = before.transactions.filter(
        transaction => !transaction.recurringBillId && transaction.recurringOccurrenceDate
      ).length
      before.transactions = before.transactions.map(transaction =>
        transaction.recurringBillId
          ? transaction
          : { ...transaction, recurringOccurrenceDate: null }
      )

      const report = await importSnapshot(
        validateImportPayload({
          mode: 'replace',
          confirmation: 'SUBSTITUIR',
          data: raw
        }),
        { client: tx }
      )

      if (orphanLinks > 0) {
        assert.ok(report.warnings.some(warning => /ocorrência incompleto/.test(warning)))
      }

      const after = normalizeSnapshot(await exportSnapshot(tx))
      assert.deepEqual(after, before)

      throw new Rollback()
    }, { timeout: 60000 }),
    error => error instanceof Rollback
  )
})

test('merge de ocorrência já existente com outro ID não aborta a importação', async () => {
  const category = await categoryService.createCategory({ name: unique('MergeOcc'), type: 'expense' })
  let bill

  try {
    bill = await recurringBillService.createRecurringBill({
      description: unique('Conta merge'),
      amount: 100,
      categoryId: category.id,
      dueDay: 10,
      frequency: 'monthly',
      startDate: '2026-01-10'
    })
    await recurringBillService.markOccurrencePaid(bill.id, '2026-12-10')

    const report = await importSnapshot(validateImportPayload({
      data: {
        recurringBills: [{
          id: bill.id,
          description: bill.description,
          amount: 100,
          dueDay: 10,
          frequency: 'monthly',
          startDate: '2026-01-10'
        }],
        transactions: [{
          id: `merge-occ-${unique('tx')}`,
          description: 'Duplicada',
          amount: 100,
          type: 'expense',
          date: '2026-12-10',
          recurringBillId: bill.id,
          recurringOccurrenceDate: '2026-12-10'
        }]
      }
    }))

    assert.ok(report.warnings.some(warning => /já existe uma movimentação para esta ocorrência/.test(warning)))
    assert.equal(await prisma.transaction.count({ where: { recurringBillId: bill.id } }), 1)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('replace sem nenhum registro importável é cancelado e mantém os dados', async () => {
  const sentinel = await createSentinel()

  try {
    await assert.rejects(
      importSnapshot(validateImportPayload({
        mode: 'replace',
        confirmation: 'SUBSTITUIR',
        data: {
          recurringBillOccurrences: [{
            recurringBillId: 'conta-inexistente',
            dueDate: '2026-12-10',
            amount: 10
          }]
        }
      })),
      error => /Nada pôde ser importado/.test(error.message)
    )

    assert.ok(await prisma.category.findUnique({ where: { id: sentinel.category.id } }))
    assert.ok(await prisma.transaction.findUnique({ where: { id: sentinel.transaction.id } }))
  } finally {
    await removeSentinel(sentinel)
  }
})
