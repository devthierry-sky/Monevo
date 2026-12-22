import { prisma } from '../lib/prisma.js'
import { withSerializableRetry } from '../lib/prismaTransactions.js'

const CATEGORY_TYPE_COLORS = {
  income: '#3fb950',
  expense: '#f85149',
  investment: '#1f6feb'
}

const normalizeCategoryName = value =>
  String(value ?? '').trim().replace(/\s+/g, ' ')

const categoryNameKey = value =>
  normalizeCategoryName(value).toLocaleLowerCase('pt-BR')

export class CategoryError extends Error {
  constructor(field, message, code = 'CATEGORY_ERROR') {
    super(message)
    this.name = 'CategoryError'
    this.field = field
    this.code = code
    this.statusCode = code === 'CATEGORY_CONFLICT' ? 409 : 400
  }
}

function categoryData(input) {
  const type = input.type
  return {
    name: normalizeCategoryName(input.name),
    type,
    icon: input.icon ?? null,
    color: input.color ?? CATEGORY_TYPE_COLORS[type] ?? null
  }
}

async function assertUniqueName(db, name, type, excludeId = null) {
  const key = categoryNameKey(name)
  const candidates = await db.category.findMany({
    where: {
      type,
      ...(excludeId ? { id: { not: excludeId } } : {})
    },
    select: { id: true, name: true }
  })

  if (candidates.some(category => categoryNameKey(category.name) === key)) {
    throw new CategoryError(
      'name',
      'Já existe uma categoria com este nome neste tipo',
      'CATEGORY_CONFLICT'
    )
  }
}

async function countReferences(db, categoryId) {
  const transactions = await db.transaction.count({ where: { categoryId } })
  const budgets = await db.budget.count({ where: { categoryId } })
  const goals = await db.goal.count({ where: { categoryId } })
  const recurringBills = await db.recurringBill.count({ where: { categoryId } })

  return { transactions, budgets, goals, recurringBills }
}

export async function getAllCategories() {
  return prisma.category.findMany({
    orderBy: {
      name: 'asc'
    }
  })
}

export async function getCategoryById(id) {
  return prisma.category.findUnique({
    where: { id }
  })
}

export async function createCategory(input) {
  const data = categoryData(input)
  await assertUniqueName(prisma, data.name, data.type)

  return prisma.category.create({ data })
}

export async function updateCategory(id, input) {
  const data = categoryData(input)

  return prisma.$transaction(async tx => {
    const existing = await tx.category.findUnique({ where: { id } })
    if (!existing) {
      const error = new Error('Categoria não encontrada.')
      error.code = 'P2025'
      throw error
    }

    await assertUniqueName(tx, data.name, data.type, id)

    if (existing.type !== data.type) {
      const usage = await countReferences(tx, id)

      if (Object.values(usage).some(count => count > 0)) {
        throw new CategoryError(
          'type',
          'O tipo não pode ser alterado porque esta categoria possui vínculos.'
        )
      }
    }

    return tx.category.update({
      where: { id },
      data
    })
  })
}

export async function deleteCategory(id, targetId = null) {
  return withSerializableRetry(async tx => {
    const category = await tx.category.findUnique({ where: { id } })

    if (!category) {
      const error = new Error('Categoria não encontrada.')
      error.code = 'P2025'
      throw error
    }

    if (!targetId) {
      const usage = await countReferences(tx, id)

      // As FKs usam ON DELETE SET NULL: o histórico é preservado sem categoria.
      await tx.category.delete({ where: { id } })

      return {
        category,
        target: null,
        transactions: usage.transactions,
        budgets: usage.budgets,
        goals: usage.goals,
        recurringBills: usage.recurringBills,
        mergedBudgets: 0
      }
    }

    const target = await tx.category.findUnique({ where: { id: targetId } })

    if (!target) {
      throw new CategoryError('target', 'Categoria de destino não encontrada')
    }

    if (id === targetId) {
      throw new CategoryError('target', 'Selecione uma categoria de destino diferente')
    }

    if (category.type !== target.type) {
      throw new CategoryError('target', 'A categoria de destino deve ser do mesmo tipo')
    }

    const transactions = await tx.transaction.updateMany({
      where: { categoryId: id },
      data: { categoryId: targetId }
    })
    const goals = await tx.goal.updateMany({
      where: { categoryId: id },
      data: { categoryId: targetId }
    })
    const recurringBills = await tx.recurringBill.updateMany({
      where: { categoryId: id },
      data: { categoryId: targetId }
    })

    const sourceBudgets = await tx.budget.findMany({
      where: { categoryId: id }
    })

    let mergedBudgets = 0

    for (const budget of sourceBudgets) {
      const targetBudget = await tx.budget.findFirst({
        where: {
          categoryId: targetId,
          monthYear: budget.monthYear,
          id: { not: budget.id }
        }
      })

      if (targetBudget) {
        await tx.budget.update({
          where: { id: targetBudget.id },
          data: {
            limit: Math.round(
              (Number(targetBudget.limit) + Number(budget.limit)) * 100
            ) / 100
          }
        })
        await tx.budget.delete({ where: { id: budget.id } })
        mergedBudgets += 1
      } else {
        await tx.budget.update({
          where: { id: budget.id },
          data: { categoryId: targetId }
        })
      }
    }

    await tx.category.delete({ where: { id } })

    return {
      category,
      target,
      transactions: transactions.count,
      budgets: sourceBudgets.length,
      goals: goals.count,
      recurringBills: recurringBills.count,
      mergedBudgets
    }
  })
}
