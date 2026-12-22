import { prisma } from '../lib/prisma.js'
import { formatDateOnly } from '../lib/dates.js'
import { withSerializableRetry } from '../lib/prismaTransactions.js'

function serializeTransaction(transaction) {
  if (!transaction) return null

  return {
    ...transaction,
    amount: Number(transaction.amount),
    date: formatDateOnly(transaction.date),
    recurringOccurrenceDate: formatDateOnly(
      transaction.recurringOccurrenceDate
    )
  }
}

async function assertCategoryForType(db, categoryId, type) {
  if (!categoryId) return

  const category = await db.category.findUnique({
    where: { id: categoryId }
  })

  if (!category || category.type !== type) {
    throw new Error('INVALID_CATEGORY')
  }
}

function assertRecurringLink(data) {
  const hasBill = Boolean(data.recurringBillId)
  const hasDate = Boolean(data.recurringOccurrenceDate)

  if (hasBill !== hasDate) {
    throw new Error('INVALID_RECURRING_LINK')
  }

  if (hasBill && data.type !== 'expense') {
    throw new Error('RECURRING_LINK_REQUIRES_EXPENSE')
  }

  if (data.investmentId && data.type !== 'investment') {
    throw new Error('INVALID_INVESTMENT')
  }
}

function occurrenceDate(data) {
  return data.recurringOccurrenceDate
    ? new Date(`${data.recurringOccurrenceDate}T00:00:00.000Z`)
    : null
}

async function assertNoDuplicateOccurrence(db, data, excludeId = null) {
  if (!data.recurringBillId || !data.recurringOccurrenceDate) return

  const existing = await db.transaction.findFirst({
    where: {
      recurringBillId: data.recurringBillId,
      recurringOccurrenceDate: occurrenceDate(data),
      ...(excludeId ? { id: { not: excludeId } } : {})
    }
  })

  if (existing) throw new Error('DUPLICATE_OCCURRENCE')
}

async function syncOccurrenceFromTransaction(tx, transaction) {
  if (!transaction.recurringBillId || !transaction.recurringOccurrenceDate) return

  const recurringBillId = transaction.recurringBillId
  const dueDate = transaction.recurringOccurrenceDate
  const where = {
    recurringBillId_dueDate: { recurringBillId, dueDate }
  }

  const occurrence = await tx.recurringBillOccurrence.findUnique({ where })

  if (!occurrence) {
    await tx.recurringBillOccurrence.create({
      data: {
        recurringBillId,
        dueDate,
        amount: transaction.amount,
        isPaid: true,
        paidAt: new Date(),
        transactionId: transaction.id
      }
    })
    return
  }

  await tx.recurringBillOccurrence.update({
    where: { id: occurrence.id },
    data: {
      isPaid: true,
      paidAt: occurrence.paidAt ?? new Date(),
      transactionId: transaction.id,
      amount: transaction.amount
    }
  })
}

function transactionData(data) {
  return {
    description: data.description,
    amount: data.amount,
    type: data.type,
    date: new Date(`${data.date}T00:00:00.000Z`),
    categoryId: data.categoryId ?? null,
    notes: data.notes ?? null,
    recurringBillId: data.recurringBillId ?? null,
    recurringOccurrenceDate: occurrenceDate(data),
    investmentId: data.investmentId ?? null
  }
}

export async function getAllTransactions() {
  const transactions = await prisma.transaction.findMany({
    orderBy: {
      date: 'desc'
    },
    include: {
      category: true
    }
  })

  return transactions.map(serializeTransaction)
}

export async function getTransactionById(id) {
  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: {
      category: true
    }
  })

  return serializeTransaction(transaction)
}

export async function createTransaction(data) {
  await assertCategoryForType(prisma, data.categoryId, data.type)
  assertRecurringLink(data)

  return withSerializableRetry(async tx => {
    await assertNoDuplicateOccurrence(tx, data)

    const transaction = await tx.transaction.create({
      data: transactionData(data),
      include: { category: true }
    })

    await syncOccurrenceFromTransaction(tx, transaction)

    return serializeTransaction(transaction)
  })
}

export async function updateTransaction(id, data) {
  await assertCategoryForType(prisma, data.categoryId, data.type)
  assertRecurringLink(data)

  return withSerializableRetry(async tx => {
    const current = await tx.transaction.findUnique({ where: { id } })

    if (!current) {
      const error = new Error('Movimentação não encontrada.')
      error.code = 'P2025'
      throw error
    }

    const currentDate = formatDateOnly(current.recurringOccurrenceDate)
    const nextDate = data.recurringOccurrenceDate ?? null
    const linkChanged =
      (current.recurringBillId ?? null) !== (data.recurringBillId ?? null) ||
      currentDate !== nextDate

    // O vínculo com a ocorrência é gerenciado pelos endpoints da conta
    // recorrente; mudá-lo por aqui dessincronizaria pagamentos e despesas.
    if (linkChanged) throw new Error('RECURRING_LINK_LOCKED')

    await assertNoDuplicateOccurrence(tx, data, id)

    const transaction = await tx.transaction.update({
      where: { id },
      data: transactionData(data),
      include: { category: true }
    })

    await syncOccurrenceFromTransaction(tx, transaction)

    return serializeTransaction(transaction)
  })
}

export async function deleteTransaction(id) {
  return withSerializableRetry(async tx => {
    const transaction = await tx.transaction.findUnique({
      where: { id }
    })

    if (!transaction) {
      const error = new Error('Movimentação não encontrada.')
      error.code = 'P2025'
      throw error
    }

    // Excluir a despesa de uma ocorrência paga também a desmarca, desde que
    // não reste outra despesa para a mesma ocorrência. O registro da
    // ocorrência é preservado (histórico), apenas perde o vínculo pago.
    if (transaction.recurringBillId && transaction.recurringOccurrenceDate) {
      const remaining = await tx.transaction.count({
        where: {
          recurringBillId: transaction.recurringBillId,
          recurringOccurrenceDate: transaction.recurringOccurrenceDate,
          id: { not: id }
        }
      })

      if (remaining === 0) {
        const occurrence = await tx.recurringBillOccurrence.findFirst({
          where: {
            OR: [
              { transactionId: transaction.id },
              {
                recurringBillId: transaction.recurringBillId,
                dueDate: transaction.recurringOccurrenceDate
              }
            ]
          }
        })

        if (occurrence) {
          await tx.recurringBillOccurrence.update({
            where: { id: occurrence.id },
            data: {
              isPaid: false,
              paidAt: null,
              transactionId: null
            }
          })
        }
      }
    }

    return tx.transaction.delete({ where: { id } })
  })
}
