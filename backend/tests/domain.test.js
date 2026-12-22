import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { prisma } from '../src/lib/prisma.js'
import * as categoryService from '../src/services/categoryService.js'
import * as recurringBillService from '../src/services/recurringBillService.js'
import * as transactionService from '../src/services/transactionService.js'
import * as investmentService from '../src/services/investmentService.js'
import * as budgetService from '../src/services/budgetService.js'
import { cleanupCategory, cleanupInvestment, cleanupRecurringBill, unique } from './helpers.js'

after(async () => {
  await prisma.$disconnect()
})

test('categoria: reatribui vínculos e consolida orçamentos do mesmo mês', async () => {
  const source = await categoryService.createCategory({ name: unique('Origem'), type: 'expense' })
  const target = await categoryService.createCategory({ name: unique('Destino'), type: 'expense' })

  try {
    const transaction = await prisma.transaction.create({
      data: {
        description: 'Movimentação de teste',
        amount: 50,
        type: 'expense',
        date: new Date('2026-12-01T00:00:00.000Z'),
        categoryId: source.id
      }
    })
    const goal = await prisma.goal.create({
      data: {
        name: 'Meta de teste',
        targetAmount: 1000,
        currentAmount: 10,
        deadline: new Date('2026-12-31T00:00:00.000Z'),
        categoryId: source.id
      }
    })
    const bill = await prisma.recurringBill.create({
      data: {
        description: 'Conta de teste',
        amount: 100,
        categoryId: source.id,
        dueDay: 10,
        frequency: 'monthly',
        startDate: new Date('2026-01-10T00:00:00.000Z')
      }
    })
    const sourceBudget = await prisma.budget.create({
      data: { monthYear: '2026-12', categoryId: source.id, limit: 100 }
    })
    const targetBudget = await prisma.budget.create({
      data: { monthYear: '2026-12', categoryId: target.id, limit: 250 }
    })

    const result = await categoryService.deleteCategory(source.id, target.id)

    assert.equal(result.transactions, 1)
    assert.equal(result.budgets, 1)
    assert.equal(result.goals, 1)
    assert.equal(result.recurringBills, 1)
    assert.equal(result.mergedBudgets, 1)

    const merged = await prisma.budget.findUnique({ where: { id: targetBudget.id } })
    assert.equal(Number(merged.limit), 350)
    assert.equal(await prisma.budget.findUnique({ where: { id: sourceBudget.id } }), null)

    const movedTransaction = await prisma.transaction.findUnique({ where: { id: transaction.id } })
    assert.equal(movedTransaction.categoryId, target.id)
    assert.equal((await prisma.goal.findUnique({ where: { id: goal.id } })).categoryId, target.id)
    assert.equal((await prisma.recurringBill.findUnique({ where: { id: bill.id } })).categoryId, target.id)
  } finally {
    await cleanupCategory(target.id)
    await cleanupCategory(source.id)
  }
})

test('categoria: bloqueia tipo com vínculos e nome duplicado no mesmo tipo', async () => {
  const category = await categoryService.createCategory({ name: unique('Moradia'), type: 'expense' })
  const other = await categoryService.createCategory({ name: unique('Contas'), type: 'expense' })

  try {
    await prisma.goal.create({
      data: {
        name: 'Meta vinculada',
        targetAmount: 100,
        deadline: new Date('2026-12-31T00:00:00.000Z'),
        categoryId: category.id
      }
    })

    await assert.rejects(
      categoryService.updateCategory(category.id, { name: category.name, type: 'income' }),
      error => error.field === 'type'
    )

    await assert.rejects(
      categoryService.createCategory({ name: other.name.toUpperCase(), type: 'expense' }),
      error => error.field === 'name' && error.statusCode === 409
    )
  } finally {
    await cleanupCategory(other.id)
    await cleanupCategory(category.id)
  }
})

test('recorrência: pagar duas vezes não duplica; editar valor atualiza a despesa; desmarcar remove', async () => {
  const category = await categoryService.createCategory({ name: unique('Recorrência'), type: 'expense' })
  let bill

  try {
    bill = await recurringBillService.createRecurringBill({
      description: 'Internet',
      amount: 100,
      amountMode: 'variable',
      categoryId: category.id,
      dueDay: 5,
      frequency: 'monthly',
      startDate: '2026-01-05'
    })

    const first = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-05')
    assert.equal(first.created, true)

    const second = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-05')
    assert.equal(second.alreadyPaid, true)
    assert.equal(
      await prisma.transaction.count({ where: { recurringBillId: bill.id } }),
      1
    )

    const updated = await recurringBillService.setOccurrenceAmount(bill.id, '2026-12-05', 275.5)
    assert.equal(updated.transactionUpdated, true)
    const linked = await prisma.transaction.findFirst({ where: { recurringBillId: bill.id } })
    assert.equal(Number(linked.amount), 275.5)

    const unpaid = await recurringBillService.markOccurrenceUnpaid(bill.id, '2026-12-05')
    assert.equal(unpaid.removed, true)
    assert.equal(await prisma.transaction.count({ where: { recurringBillId: bill.id } }), 0)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('transação: excluir a despesa de ocorrência paga também desmarca a ocorrência', async () => {
  const category = await categoryService.createCategory({ name: unique('Exclusão'), type: 'expense' })
  let bill

  try {
    bill = await recurringBillService.createRecurringBill({
      description: 'Água',
      amount: 80,
      categoryId: category.id,
      dueDay: 7,
      frequency: 'monthly',
      startDate: '2026-01-07'
    })
    const paid = await recurringBillService.markOccurrencePaid(bill.id, '2026-12-07')

    await transactionService.deleteTransaction(paid.transaction.id)

    const stored = await prisma.recurringBillOccurrence.findFirst({
      where: { recurringBillId: bill.id }
    })
    assert.equal(stored.isPaid, false)
    assert.equal(stored.transactionId, null)
    assert.equal(await prisma.transaction.count({ where: { recurringBillId: bill.id } }), 0)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('transação: aporte vinculado ao investimento persiste investmentId', async () => {
  const investment = await investmentService.createInvestment({
    name: unique('CDB'),
    type: 'Renda Fixa',
    amount: 1000,
    date: '2026-12-01'
  })

  try {
    assert.equal(typeof investment.amount, 'number')
    assert.equal(investment.date, '2026-12-01')

    const contribution = await transactionService.createTransaction({
      description: 'Aporte teste',
      amount: 200,
      type: 'investment',
      date: '2026-12-21',
      investmentId: investment.id
    })

    assert.equal(contribution.investmentId, investment.id)

    await assert.rejects(
      transactionService.createTransaction({
        description: 'Vínculo inválido',
        amount: 10,
        type: 'expense',
        date: '2026-12-21',
        investmentId: investment.id
      }),
      error => error.message === 'INVALID_INVESTMENT'
    )
  } finally {
    await cleanupInvestment(investment.id)
  }
})

test('transação: vínculo de ocorrência exige tipo despesa', async () => {
  await assert.rejects(
    transactionService.createTransaction({
      description: 'Receita vinculada',
      amount: 10,
      type: 'income',
      date: '2026-12-01',
      recurringBillId: 'conta-qualquer',
      recurringOccurrenceDate: '2026-12-01'
    }),
    error => error.message === 'RECURRING_LINK_REQUIRES_EXPENSE'
  )
})

test('recorrência: duas requisições simultâneas para pagar a mesma ocorrência não duplicam', async () => {
  const category = await categoryService.createCategory({ name: unique('Concorrência'), type: 'expense' })
  let bill

  try {
    bill = await recurringBillService.createRecurringBill({
      description: 'Internet concorrente',
      amount: 100,
      categoryId: category.id,
      dueDay: 5,
      frequency: 'monthly',
      startDate: '2026-01-05'
    })

    const results = await Promise.allSettled([
      recurringBillService.markOccurrencePaid(bill.id, '2026-12-05'),
      recurringBillService.markOccurrencePaid(bill.id, '2026-12-05')
    ])

    assert.deepEqual(
      results.map(result => result.status),
      ['fulfilled', 'fulfilled'],
      'as duas requisições devem terminar após o retry'
    )
    assert.equal(
      await prisma.transaction.count({ where: { recurringBillId: bill.id } }),
      1
    )

    const stored = await prisma.recurringBillOccurrence.findMany({
      where: { recurringBillId: bill.id }
    })
    assert.equal(stored.filter(occurrence => occurrence.isPaid).length, 1)
    assert.equal(stored.length, 1)
  } finally {
    if (bill) await cleanupRecurringBill(bill.id)
    await cleanupCategory(category.id)
  }
})

test('categoria: excluir sem destino preserva histórico e anula os vínculos', async () => {
  const category = await categoryService.createCategory({ name: unique('Sem destino'), type: 'expense' })

  try {
    const transaction = await prisma.transaction.create({
      data: {
        description: 'Histórico', amount: 10, type: 'expense',
        date: new Date('2026-12-01T00:00:00.000Z'), categoryId: category.id
      }
    })
    const budget = await prisma.budget.create({
      data: { monthYear: '2026-12', categoryId: category.id, limit: 100 }
    })
    const goal = await prisma.goal.create({
      data: {
        name: 'Meta', targetAmount: 100,
        deadline: new Date('2026-12-31T00:00:00.000Z'), categoryId: category.id
      }
    })
    const bill = await prisma.recurringBill.create({
      data: {
        description: 'Conta', amount: 10, categoryId: category.id, dueDay: 5,
        frequency: 'monthly', startDate: new Date('2026-01-05T00:00:00.000Z')
      }
    })

    const result = await categoryService.deleteCategory(category.id)

    assert.equal(result.transactions, 1)
    assert.equal(result.budgets, 1)
    assert.equal(result.goals, 1)
    assert.equal(result.recurringBills, 1)
    assert.equal((await prisma.transaction.findUnique({ where: { id: transaction.id } })).categoryId, null)
    assert.equal((await prisma.budget.findUnique({ where: { id: budget.id } })).categoryId, null)
    assert.equal((await prisma.goal.findUnique({ where: { id: goal.id } })).categoryId, null)
    assert.equal((await prisma.recurringBill.findUnique({ where: { id: bill.id } })).categoryId, null)

    await prisma.transaction.delete({ where: { id: transaction.id } })
    await prisma.budget.delete({ where: { id: budget.id } })
    await prisma.goal.delete({ where: { id: goal.id } })
    await prisma.recurringBill.delete({ where: { id: bill.id } })
  } finally {
    await cleanupCategory(category.id)
  }
})

test('orçamento: duplicata por categoria/mês é rejeitada', async () => {
  const category = await categoryService.createCategory({ name: unique('Orçamento'), type: 'expense' })
  let budget

  try {
    budget = await budgetService.createBudget({
      monthYear: '2026-12', categoryId: category.id, limit: 100
    })

    await assert.rejects(
      budgetService.createBudget({
        monthYear: '2026-12', categoryId: category.id, limit: 200
      }),
      error => error.code === 'BUDGET_CONFLICT'
    )
  } finally {
    if (budget) await prisma.budget.deleteMany({ where: { id: budget.id } })
    await cleanupCategory(category.id)
  }
})
