
import { prisma } from '../lib/prisma.js'

function formatDate(value) {
  if (!value) return null
  return value.toISOString().slice(0, 10)
}

function serializeTransaction(transaction) {
  if (!transaction) return null

  return {
    ...transaction,
    amount: Number(transaction.amount),
    date: formatDate(transaction.date),
    recurringOccurrenceDate: formatDate(
      transaction.recurringOccurrenceDate
    )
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
  if (data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId }
    })

    if (!category || category.type !== data.type) {
      throw new Error('INVALID_CATEGORY')
    }
  }

  const transaction = await prisma.transaction.create({
    data: {
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: new Date(`${data.date}T00:00:00.000Z`),
      categoryId: data.categoryId ?? null,
      notes: data.notes ?? null,
      recurringBillId: data.recurringBillId ?? null,
      recurringOccurrenceDate: data.recurringOccurrenceDate
        ? new Date(`${data.recurringOccurrenceDate}T00:00:00.000Z`)
        : null
    },
    include: {
      category: true
    }
  })

  return serializeTransaction(transaction)
}

export async function updateTransaction(id, data) {
  if (data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId }
    })

    if (!category || category.type !== data.type) {
      throw new Error('INVALID_CATEGORY')
    }
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      description: data.description,
      amount: data.amount,
      type: data.type,
      date: new Date(`${data.date}T00:00:00.000Z`),
      categoryId: data.categoryId ?? null,
      notes: data.notes ?? null,
      recurringBillId: data.recurringBillId ?? null,
      recurringOccurrenceDate: data.recurringOccurrenceDate
        ? new Date(`${data.recurringOccurrenceDate}T00:00:00.000Z`)
        : null
    },
    include: {
      category: true
    }
  })

  return serializeTransaction(transaction)
}

export async function deleteTransaction(id) {
  return prisma.transaction.delete({
    where: { id }
  })
}
