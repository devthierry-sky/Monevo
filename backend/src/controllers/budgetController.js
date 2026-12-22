import { z } from 'zod'
import * as budgetService from '../services/budgetService.js'

const monthYearSchema = z.string().regex(
  /^\d{4}-(0[1-9]|1[0-2])$/,
  'O mês deve estar no formato YYYY-MM.'
)

const budgetSchema = z.object({
  monthYear: monthYearSchema,
  categoryId: z.string().uuid().nullable().optional(),
  limit: z.union([
    z.string().regex(/^\d+(\.\d{1,2})?$/, 'Valor inválido.'),
    z.number().finite()
  ]).transform(value =>
    typeof value === 'number' ? value.toFixed(2) : value
  ).refine(value => Number(value) > 0, 'O limite deve ser maior que zero.')
})

function handleServiceError(error, res, action) {
  if (error.code === 'P2025') {
    return res.status(404).json({ error: 'Orçamento não encontrado.' })
  }

  if (error.code === 'CATEGORY_NOT_FOUND') {
    return res.status(404).json({ error: 'Categoria não encontrada.' })
  }

  if (error.code === 'INVALID_CATEGORY_TYPE') {
    return res.status(400).json({
      error: 'O orçamento deve utilizar uma categoria de despesa.'
    })
  }

  if (error.code === 'BUDGET_CONFLICT' || error.code === 'P2002') {
    return res.status(409).json({
      error: 'Já existe um orçamento para esta categoria neste mês.'
    })
  }

  console.error(error)
  return res.status(500).json({ error: `Erro ao ${action} orçamento.` })
}

export async function getAll(req, res) {
  try {
    const budgets = await budgetService.getAllBudgets()
    return res.status(200).json(budgets)
  } catch (error) {
    return handleServiceError(error, res, 'buscar')
  }
}

export async function getById(req, res) {
  try {
    const budget = await budgetService.getBudgetById(req.params.id)

    if (!budget) {
      return res.status(404).json({ error: 'Orçamento não encontrado.' })
    }

    return res.status(200).json(budget)
  } catch (error) {
    return handleServiceError(error, res, 'buscar')
  }
}

export async function getByMonth(req, res) {
  const validation = monthYearSchema.safeParse(req.params.monthYear)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Mês inválido. Utilize o formato YYYY-MM.'
    })
  }

  try {
    const budgets = await budgetService.getBudgetsByMonth(validation.data)
    return res.status(200).json(budgets)
  } catch (error) {
    return handleServiceError(error, res, 'buscar')
  }
}

export async function create(req, res) {
  const validation = budgetSchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const budget = await budgetService.createBudget(validation.data)
    return res.status(201).json(budget)
  } catch (error) {
    return handleServiceError(error, res, 'criar')
  }
}

export async function update(req, res) {
  const validation = budgetSchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const budget = await budgetService.updateBudget(
      req.params.id,
      validation.data
    )

    return res.status(200).json(budget)
  } catch (error) {
    return handleServiceError(error, res, 'atualizar')
  }
}

export async function remove(req, res) {
  try {
    await budgetService.deleteBudget(req.params.id)

    return res.status(200).json({
      message: 'Orçamento excluído com sucesso.'
    })
  } catch (error) {
    return handleServiceError(error, res, 'excluir')
  }
}
