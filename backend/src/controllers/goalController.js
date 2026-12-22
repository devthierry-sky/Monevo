import { z } from 'zod'
import * as goalService from '../services/goalService.js'

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'A data deve estar no formato YYYY-MM-DD.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().split('T')[0] === value
  }, 'Data inválida.')

const amountSchema = z.union([
  z.string().regex(/^\d+(\.\d{1,2})?$/, 'Valor inválido.'),
  z.number().finite()
    .transform((value) => value.toFixed(2))
]).pipe(
  z.string().refine((value) => Number(value) > 0, 'O valor deve ser maior que zero.')
)

const currentAmountSchema = z.union([
  z.string().regex(/^\d+(\.\d{1,2})?$/, 'Valor inválido.'),
  z.number().finite()
    .transform((value) => value.toFixed(2))
]).pipe(
  z.string().refine((value) => Number(value) >= 0, 'O valor atual não pode ser negativo.')
)

const goalSchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório.').max(100),
  targetAmount: amountSchema,
  currentAmount: currentAmountSchema.optional(),
  deadline: dateSchema,
  categoryId: z.string().uuid().nullable().optional()
})

function handleServiceError(res, error) {
  if (error.code === 'P2025') {
    return res.status(404).json({ error: 'Meta não encontrada.' })
  }

  if (error.code === 'P2003') {
    return res.status(400).json({ error: 'Categoria inválida.' })
  }

  console.error(error)
  return res.status(500).json({ error: 'Erro interno do servidor.' })
}

export async function getAll(req, res) {
  try {
    const goals = await goalService.getAllGoals()
    return res.status(200).json(goals)
  } catch (error) {
    return handleServiceError(res, error)
  }
}

export async function getById(req, res) {
  try {
    const goal = await goalService.getGoalById(req.params.id)

    if (!goal) {
      return res.status(404).json({ error: 'Meta não encontrada.' })
    }

    return res.status(200).json(goal)
  } catch (error) {
    return handleServiceError(res, error)
  }
}

export async function create(req, res) {
  const result = goalSchema.safeParse(req.body)

  if (!result.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: result.error.flatten()
    })
  }

  try {
    const goal = await goalService.createGoal(result.data)
    return res.status(201).json(goal)
  } catch (error) {
    return handleServiceError(res, error)
  }
}

export async function update(req, res) {
  const result = goalSchema.safeParse(req.body)

  if (!result.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: result.error.flatten()
    })
  }

  try {
    const goal = await goalService.updateGoal(req.params.id, result.data)
    return res.status(200).json(goal)
  } catch (error) {
    return handleServiceError(res, error)
  }
}

export async function remove(req, res) {
  try {
    await goalService.deleteGoal(req.params.id)
    return res.status(200).json({ message: 'Meta excluída com sucesso.' })
  } catch (error) {
    return handleServiceError(res, error)
  }
}
