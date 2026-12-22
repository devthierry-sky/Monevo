import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../src/lib/prisma.js'
import {
  importSnapshot,
  validateImportPayload,
  exportSnapshot,
  MaintenanceError
} from '../src/services/maintenanceService.js'
import { unique } from './helpers.js'

after(async () => {
  await prisma.$disconnect()
})

function buildPayload(suffix) {
  const categoryId = `test-cat-${suffix}`
  const investmentId = `test-inv-${suffix}`
  const billId = `test-bill-${suffix}`
  const transactionId = `test-tx-${suffix}`
  const contributionId = `test-tx-inv-${suffix}`
  const budgetId = `test-budget-${suffix}`
  const goalId = `test-goal-${suffix}`

  return {
    ids: { categoryId, investmentId, billId, transactionId, contributionId, budgetId, goalId },
    payload: validateImportPayload({
      mode: 'merge',
      data: {
        categories: [
          { id: categoryId, name: `Importada ${suffix}`, type: 'expense', icon: 'Home', color: '#f85149' }
        ],
        investments: [
          { id: investmentId, name: `Importado ${suffix}`, type: 'Renda Fixa', amount: 500, date: '2026-12-01' }
        ],
        recurringBills: [
          {
            id: billId,
            description: `Conta ${suffix}`,
            amount: 90,
            amountMode: 'fixed',
            categoryId,
            dueDay: 10,
            frequency: 'monthly',
            startDate: '2026-01-10',
            paidOccurrences: [],
            occurrenceAmounts: {}
          }
        ],
        transactions: [
          {
            id: transactionId,
            description: `Despesa ${suffix}`,
            amount: 90,
            type: 'expense',
            date: '2026-12-10',
            categoryId,
            recurringBillId: billId,
            recurringOccurrenceDate: '2026-12-10'
          },
          {
            id: contributionId,
            description: `Aporte ${suffix}`,
            amount: 150,
            type: 'investment',
            date: '2026-12-11',
            investmentId
          }
        ],
        budgets: [
          { id: budgetId, monthYear: '2026-12', categoryId, limit: 400 }
        ],
        goals: [
          { id: goalId, name: `Meta ${suffix}`, targetAmount: 1000, currentAmount: 25, deadline: '2026-12-31', categoryId }
        ]
      }
    })
  }
}

async function cleanup(payload) {
  const { ids } = payload
  await prisma.transaction.deleteMany({
    where: { id: { in: [ids.transactionId, ids.contributionId] } }
  })
  await prisma.budget.deleteMany({ where: { id: ids.budgetId } })
  await prisma.goal.deleteMany({ where: { id: ids.goalId } })
  await prisma.recurringBill.deleteMany({ where: { id: ids.billId } })
  await prisma.investment.deleteMany({ where: { id: ids.investmentId } })
  await prisma.category.deleteMany({ where: { id: ids.categoryId } })
}

test('importação: primeira execução cria, segunda reutiliza/ignora (idempotente)', async () => {
  const built = buildPayload(unique('imp').replace(/[^a-z0-9-]/gi, '').slice(0, 40))

  try {
    const first = await importSnapshot(built.payload)
    assert.equal(first.categories.created, 1)
    assert.equal(first.transactions.created, 2)
    assert.equal(first.budgets.created, 1)
    assert.equal(first.goals.created, 1)

    const second = await importSnapshot(built.payload)
    assert.equal(second.categories.created, 0)
    assert.equal(second.categories.reused, 1)
    assert.equal(second.transactions.created, 0)
    assert.equal(second.transactions.skipped, 2)
    assert.equal(second.budgets.created, 0)
    assert.equal(second.goals.created, 0)

    assert.equal(await prisma.transaction.count({ where: { id: built.ids.transactionId } }), 1)
  } finally {
    await cleanup(built)
  }
})

test('importação: vínculos inexistentes viram null com aviso, sem falhar', async () => {
  const suffix = unique('orphan').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const payload = validateImportPayload({
    data: {
      transactions: [
        {
          id: `test-orphan-${suffix}`,
          description: 'Órfã',
          amount: 10,
          type: 'expense',
          date: '2026-12-01',
          categoryId: 'categoria-inexistente',
          recurringBillId: 'conta-inexistente'
        }
      ]
    }
  })

  try {
    const report = await importSnapshot(payload)
    assert.equal(report.transactions.created, 1)
    assert.ok(report.warnings.length >= 2)
    const stored = await prisma.transaction.findUnique({ where: { id: `test-orphan-${suffix}` } })
    assert.equal(stored.categoryId, null)
    assert.equal(stored.recurringBillId, null)
  } finally {
    await prisma.transaction.deleteMany({ where: { id: `test-orphan-${suffix}` } })
  }
})

test('importação: substituição exige confirmação explícita e payload inválido é rejeitado', async () => {
  await assert.rejects(
    importSnapshot({ mode: 'replace', confirmation: 'no', data: validateImportPayload({ data: {} }) }),
    error => error instanceof MaintenanceError
  )

  assert.throws(
    () => validateImportPayload({ data: { transactions: [{ description: 'sem campos' }] } }),
    error => error instanceof MaintenanceError && error.statusCode === 400
  )
})

test('importação: erro no meio da transação faz rollback completo', async () => {
  const suffix = unique('rollback').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const categoryId = `rollback-cat-${suffix}`
  const firstTransactionId = `rollback-tx-1-${suffix}`
  const invalidTransactionId = `rollback-tx-2-${suffix}`

  const payload = validateImportPayload({
    data: {
      categories: [
        { id: categoryId, name: `Rollback ${suffix}`, type: 'expense' }
      ],
      transactions: [
        {
          id: firstTransactionId,
          description: 'Válida antes da falha',
          amount: 10,
          type: 'expense',
          date: '2026-12-01',
          categoryId
        },
        {
          id: invalidTransactionId,
          description: 'Estoura a precisão NUMERIC(12,2)',
          amount: 1e20,
          type: 'expense',
          date: '2026-12-02',
          categoryId
        }
      ]
    }
  })

  await assert.rejects(importSnapshot(payload))

  assert.equal(await prisma.category.findUnique({ where: { id: categoryId } }), null)
  assert.equal(await prisma.transaction.findUnique({ where: { id: firstTransactionId } }), null)
  assert.equal(await prisma.transaction.findUnique({ where: { id: invalidTransactionId } }), null)
})

test('exportação: snapshot inclui todas as entidades e datas serializadas', async () => {
  const snapshot = await exportSnapshot()
  assert.equal(snapshot.version, 1)
  for (const key of ['categories', 'investments', 'recurringBills', 'recurringBillOccurrences', 'transactions', 'budgets', 'goals']) {
    assert.ok(Array.isArray(snapshot[key]), `${key} deve ser uma lista`)
  }
  for (const transaction of snapshot.transactions) {
    assert.match(transaction.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.equal(typeof transaction.amount, 'number')
  }
})

test('importação: IDs duplicados na mesma entidade são rejeitados', () => {
  const id = unique('dup-cat')
  assert.throws(
    () => validateImportPayload({
      data: {
        categories: [
          { id, name: 'A', type: 'expense' },
          { id, name: 'B', type: 'expense' }
        ]
      }
    }),
    error => error instanceof MaintenanceError && /ID duplicado/.test(error.message)
  )
})

test('importação: replace vazio é rejeitado para não apagar tudo sem restaurar nada', () => {
  assert.throws(
    () => validateImportPayload({ mode: 'replace', confirmation: 'SUBSTITUIR', data: {} }),
    error => error instanceof MaintenanceError && /vazio/i.test(error.message)
  )
})

test('importação: merge preserva valores já existentes', async () => {
  const suffix = unique('merge').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const categoryId = `merge-cat-${suffix}`
  const investmentId = `merge-inv-${suffix}`
  const budgetId = `merge-budget-${suffix}`

  try {
    await importSnapshot(validateImportPayload({
      data: {
        categories: [{ id: categoryId, name: `Merge ${suffix}`, type: 'expense' }],
        investments: [{ id: investmentId, name: `Inv ${suffix}`, type: 'Renda Fixa', amount: 500, date: '2026-12-01' }],
        budgets: [{ id: budgetId, monthYear: '2026-12', categoryId, limit: 400 }]
      }
    }))

    const report = await importSnapshot(validateImportPayload({
      data: {
        categories: [{ id: categoryId, name: `Merge ${suffix}`, type: 'expense' }],
        investments: [{ id: investmentId, name: `Inv ${suffix}`, type: 'Renda Fixa', amount: 777, date: '2026-12-01' }],
        budgets: [{ id: budgetId, monthYear: '2026-12', categoryId, limit: 999 }]
      }
    }))

    assert.equal(report.investments.reused, 1)
    assert.equal(report.budgets.reused, 1)
    assert.equal(Number((await prisma.investment.findUnique({ where: { id: investmentId } })).amount), 500)
    assert.equal(Number((await prisma.budget.findUnique({ where: { id: budgetId } })).limit), 400)
  } finally {
    await prisma.budget.deleteMany({ where: { id: budgetId } })
    await prisma.investment.deleteMany({ where: { id: investmentId } })
    await prisma.category.deleteMany({ where: { id: categoryId } })
  }
})

test('importação: reuso por chave natural redireciona vínculos para o ID do servidor', async () => {
  const suffix = unique('nat').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const serverId = `nat-server-${suffix}`
  const localId = `nat-local-${suffix}`
  const transactionId = `nat-tx-${suffix}`
  const name = `Moradia ${suffix}`

  const server = await prisma.category.create({
    data: { id: serverId, name, type: 'expense' }
  })

  try {
    const report = await importSnapshot(validateImportPayload({
      data: {
        categories: [{ id: localId, name, type: 'expense' }],
        transactions: [{
          id: transactionId,
          description: 'Aluguel',
          amount: 10,
          type: 'expense',
          date: '2026-12-01',
          categoryId: localId
        }]
      }
    }))

    assert.equal(report.categories.reused, 1)
    const stored = await prisma.transaction.findUnique({ where: { id: transactionId } })
    assert.equal(stored.categoryId, server.id)
  } finally {
    await prisma.transaction.deleteMany({ where: { id: transactionId } })
    await prisma.category.deleteMany({ where: { id: serverId } })
  }
})

test('importação: categoria de tipo incompatível é desvinculada com aviso', async () => {
  const suffix = unique('mismatch').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const categoryId = `mm-cat-${suffix}`
  const transactionId = `mm-tx-${suffix}`

  try {
    const report = await importSnapshot(validateImportPayload({
      data: {
        categories: [{ id: categoryId, name: `Despesa ${suffix}`, type: 'expense' }],
        transactions: [{
          id: transactionId,
          description: 'Receita',
          amount: 10,
          type: 'income',
          date: '2026-12-01',
          categoryId
        }]
      }
    }))

    assert.ok(report.warnings.some(warning => /tipo incompatível/.test(warning)))
    assert.equal((await prisma.transaction.findUnique({ where: { id: transactionId } })).categoryId, null)
  } finally {
    await prisma.transaction.deleteMany({ where: { id: transactionId } })
    await prisma.category.deleteMany({ where: { id: categoryId } })
  }
})

test('importação: valores monetários são arredondados para NUMERIC(12,2) de forma estável', async () => {
  const suffix = unique('money').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const investmentId = `money-inv-${suffix}`

  try {
    await importSnapshot(validateImportPayload({
      data: {
        investments: [{
          id: investmentId,
          name: `CDB ${suffix}`,
          type: 'Renda Fixa',
          amount: 1234.567,
          date: '2026-12-01'
        }]
      }
    }))

    const stored = (await exportSnapshot()).investments.find(item => item.id === investmentId)
    assert.equal(stored.amount, 1234.57)
  } finally {
    await prisma.investment.deleteMany({ where: { id: investmentId } })
  }
})

test('importação: virada de ano preserva as datas literais', async () => {
  const suffix = unique('year').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
  const ids = [`year-a-${suffix}`, `year-b-${suffix}`]

  try {
    await importSnapshot(validateImportPayload({
      data: {
        transactions: [
          { id: ids[0], description: 'Dezembro', amount: 1, type: 'expense', date: '2025-12-31' },
          { id: ids[1], description: 'Janeiro', amount: 1, type: 'expense', date: '2026-01-01' }
        ]
      }
    }))

    const stored = await prisma.transaction.findMany({
      where: { id: { in: ids } },
      orderBy: { date: 'asc' }
    })
    assert.deepEqual(stored.map(item => formatForTest(item.date)), ['2025-12-31', '2026-01-01'])
  } finally {
    await prisma.transaction.deleteMany({ where: { id: { in: ids } } })
  }
})

test('importação: datas impossíveis e fim anterior ao início são rejeitados', () => {
  for (const date of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-12-32']) {
    assert.throws(
      () => validateImportPayload({
        data: { transactions: [{ description: 'x', amount: 1, type: 'expense', date }] }
      }),
      error => error instanceof MaintenanceError
    )
  }

  assert.doesNotThrow(() => validateImportPayload({
    data: { transactions: [{ description: 'x', amount: 1, type: 'expense', date: '2024-02-29' }] }
  }))

  assert.throws(
    () => validateImportPayload({
      data: {
        recurringBills: [{
          description: 'x', amount: 1, dueDay: 5, frequency: 'monthly',
          startDate: '2026-02-10', endDate: '2026-01-10'
        }]
      }
    }),
    error => error instanceof MaintenanceError
  )
})

function formatForTest(value) {
  return value.toISOString().slice(0, 10)
}
