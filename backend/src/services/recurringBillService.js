import { prisma } from '../lib/prisma.js'

const toDate = value => new Date(`${value}T00:00:00.000Z`)

const formatDate = value => {
  if (!value) return null
  return value.toISOString().slice(0, 10)
}

function serializeTransaction(transaction) {
  return {
    ...transaction,
    amount: Number(transaction.amount),
    date: formatDate(transaction.date),
    recurringOccurrenceDate: formatDate(transaction.recurringOccurrenceDate)
  }
}

function serializeBill(bill) {
  return {
    ...bill,
    amount: Number(bill.amount),
    startDate: formatDate(bill.startDate),
    endDate: formatDate(bill.endDate),
    paidOccurrences: Array.isArray(bill.paidOccurrences)
      ? bill.paidOccurrences
      : [],
    occurrenceAmounts: bill.occurrenceAmounts ?? {},
    transactions: bill.transactions?.map(serializeTransaction) ?? []
  }
}

async function validateCategory(categoryId) {
  if (!categoryId) return

  const category = await prisma.category.findUnique({
    where: { id: categoryId }
  })

  if (!category || category.type !== 'expense') {
    throw new Error('INVALID_CATEGORY')
  }
}

const billInclude = {
  category: true,
  transactions: {
    orderBy: { date: 'desc' }
  }
}

export async function getAllRecurringBills() {
  const bills = await prisma.recurringBill.findMany({
    orderBy: { createdAt: 'desc' },
    include: billInclude
  })

  return bills.map(serializeBill)
}

export async function getRecurringBillById(id) {
  const bill = await prisma.recurringBill.findUnique({
    where: { id },
    include: billInclude
  })

  return bill ? serializeBill(bill) : null
}

export async function createRecurringBill(data) {
  await validateCategory(data.categoryId)

  const bill = await prisma.recurringBill.create({
    data: {
      description: data.description,
      amount: data.amount,
      amountMode: data.amountMode,
      categoryId: data.categoryId ?? null,
      dueDay: data.dueDay,
      frequency: data.frequency,
      startDate: toDate(data.startDate),
      endDate: data.endDate ? toDate(data.endDate) : null,
      legacyStatusMigrated: data.legacyStatusMigrated ?? false
    },
    include: billInclude
  })

  return serializeBill(bill)
}

export async function updateRecurringBill(id, data) {
  await validateCategory(data.categoryId)

  const bill = await prisma.recurringBill.update({
    where: { id },
    data: {
      description: data.description,
      amount: data.amount,
      amountMode: data.amountMode,
      categoryId: data.categoryId ?? null,
      dueDay: data.dueDay,
      frequency: data.frequency,
      startDate: toDate(data.startDate),
      endDate: data.endDate ? toDate(data.endDate) : null,
      legacyStatusMigrated: data.legacyStatusMigrated ?? false
    },
    include: billInclude
  })

  return serializeBill(bill)
}

export async function deleteRecurringBill(id) {
  await prisma.recurringBill.delete({
    where: { id }
  })

  return { message: 'Conta recorrente excluída com sucesso.' }
}

function validateOccurrenceDate(bill, date) {
  if (date < formatDate(bill.startDate)) {
    throw new Error('INVALID_OCCURRENCE_DATE')
  }

  if (bill.endDate && date > formatDate(bill.endDate)) {
    throw new Error('INVALID_OCCURRENCE_DATE')
  }
}

export async function markOccurrencePaid(id, date) {
  return prisma.$transaction(async tx => {
    const bill = await tx.recurringBill.findUnique({
      where: { id }
    })

    if (!bill) throw new Error('BILL_NOT_FOUND')

    validateOccurrenceDate(bill, date)

    const paidOccurrences = Array.isArray(bill.paidOccurrences)
      ? bill.paidOccurrences
      : []

    const existingTransaction = await tx.transaction.findFirst({
      where: {
        recurringBillId: id,
        recurringOccurrenceDate: toDate(date)
      }
    })

    if (paidOccurrences.includes(date) && existingTransaction) {
      return {
        message: 'Esta ocorrência já está paga.',
        transaction: serializeTransaction(existingTransaction)
      }
    }

    const occurrenceAmounts = bill.occurrenceAmounts ?? {}
    const amount = occurrenceAmounts[date] ?? bill.amount

    const transaction = existingTransaction
      ? await tx.transaction.update({
          where: { id: existingTransaction.id },
          data: { amount }
        })
      : await tx.transaction.create({
          data: {
            description: bill.description,
            amount,
            type: 'expense',
            date: toDate(date),
            categoryId: bill.categoryId,
            recurringBillId: bill.id,
            recurringOccurrenceDate: toDate(date)
          }
        })

    const updatedDates = [...new Set([...paidOccurrences, date])]

    await tx.recurringBill.update({
      where: { id },
      data: { paidOccurrences: updatedDates }
    })

    return {
      message: 'Ocorrência marcada como paga.',
      transaction: serializeTransaction(transaction)
    }
  })
}

export async function markOccurrenceUnpaid(id, date) {
  return prisma.$transaction(async tx => {
    const bill = await tx.recurringBill.findUnique({
      where: { id }
    })

    if (!bill) throw new Error('BILL_NOT_FOUND')

    validateOccurrenceDate(bill, date)

    const transaction = await tx.transaction.findFirst({
      where: {
        recurringBillId: id,
        recurringOccurrenceDate: toDate(date)
      }
    })

    if (transaction) {
      await tx.transaction.delete({
        where: { id: transaction.id }
      })
    }

    const paidOccurrences = Array.isArray(bill.paidOccurrences)
      ? bill.paidOccurrences
      : []

    await tx.recurringBill.update({
      where: { id },
      data: {
        paidOccurrences: paidOccurrences.filter(item => item !== date)
      }
    })

    return { message: 'Ocorrência marcada como pendente.' }
  })
}

export async function setOccurrenceAmount(id, date, amount) {
  return prisma.$transaction(async tx => {
    const bill = await tx.recurringBill.findUnique({
      where: { id }
    })

    if (!bill) throw new Error('BILL_NOT_FOUND')

    validateOccurrenceDate(bill, date)

    if (bill.amountMode !== 'variable') {
      throw new Error('BILL_NOT_VARIABLE')
    }

    const occurrenceAmounts = {
      ...(bill.occurrenceAmounts ?? {}),
      [date]: Number (amount)
    }

    await tx.recurringBill.update({
      where: { id },
      data: { occurrenceAmounts }
    })

    const transaction = await tx.transaction.findFirst({
      where: {
        recurringBillId: id,
        recurringOccurrenceDate: toDate(date)
      }
    })

    if (transaction) {
      await tx.transaction.update({
        where: { id: transaction.id },
        data: { amount }
      })
    }

    return {
      message: 'Valor da ocorrência atualizado.',
      amount: Number(amount)
    }
  })
}