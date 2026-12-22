import { prisma } from '../lib/prisma.js'

function serializeBudget(budget) {
  if (!budget) return null

  return {
    ...budget,
    limit: Number(budget.limit)
  }
}

export async function getAllBudgets() {
  const budgets = await prisma.budget.findMany({
    orderBy: [
      { monthYear: 'desc' },
      { createdAt: 'desc' }
    ]
  })

  return budgets.map(serializeBudget)
}

export async function getBudgetById(id) {
  const budget = await prisma.budget.findUnique({
    where: { id }
  })

  return serializeBudget(budget)
}

export async function getBudgetsByMonth(monthYear) {
  const budgets = await prisma.budget.findMany({
    where: { monthYear },
    orderBy: { createdAt: 'desc' }
  })

  return budgets.map(serializeBudget)
}

async function validateExpenseCategory(categoryId) {
  if (!categoryId) return

  const category = await prisma.category.findUnique({
    where: { id: categoryId }
  })

  if (!category) {
    const error = new Error('Categoria não encontrada.')
    error.code = 'CATEGORY_NOT_FOUND'
    throw error
  }

  if (category.type !== 'expense') {
    const error = new Error('O orçamento deve utilizar uma categoria de despesa.')
    error.code = 'INVALID_CATEGORY_TYPE'
    throw error
  }
}

async function assertNoDuplicate(monthYear, categoryId, excludeId = null) {
  if (!categoryId) return

  const existing = await prisma.budget.findFirst({
    where: {
      monthYear,
      categoryId,
      ...(excludeId ? { id: { not: excludeId } } : {})
    }
  })

  if (existing) {
    const error = new Error('Já existe um orçamento para esta categoria neste mês.')
    error.code = 'BUDGET_CONFLICT'
    throw error
  }
}

export async function createBudget(data) {
  await validateExpenseCategory(data.categoryId)
  await assertNoDuplicate(data.monthYear, data.categoryId)

  const budget = await prisma.budget.create({
    data: {
      monthYear: data.monthYear,
      categoryId: data.categoryId ?? null,
      limit: data.limit
    }
  })

  return serializeBudget(budget)
}

export async function updateBudget(id, data) {
  await validateExpenseCategory(data.categoryId)
  await assertNoDuplicate(data.monthYear, data.categoryId, id)

  const budget = await prisma.budget.update({
    where: { id },
    data: {
      monthYear: data.monthYear,
      categoryId: data.categoryId ?? null,
      limit: data.limit
    }
  })

  return serializeBudget(budget)
}

export async function deleteBudget(id) {
  return prisma.budget.delete({
    where: { id }
  })
}
