import { z } from 'zod'
import * as categoryService from '../services/categoryService.js'

const categorySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').max(50),
  type: z.enum(['income', 'expense', 'investment']),
  icon: z.string().max(100).nullable().optional(),
  color: z.string().max(20).nullable().optional()
})

const reassignSchema = z.object({
  targetId: z.string().min(1).nullable().optional()
})

function handleError(error, res, action) {
  if (error instanceof categoryService.CategoryError) {
    return res.status(error.statusCode ?? 400).json({
      error: error.message,
      field: error.field,
      code: error.code
    })
  }

  if (error.code === 'P2025') {
    return res.status(404).json({ error: 'Categoria não encontrada.' })
  }

  console.error(error)
  return res.status(500).json({ error: action })
}

export async function getAll(req, res) {
  try {
    const categories = await categoryService.getAllCategories()
    return res.status(200).json(categories)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar categorias.')
  }
}

export async function getById(req, res) {
  try {
    const category = await categoryService.getCategoryById(req.params.id)

    if (!category) {
      return res.status(404).json({ error: 'Categoria não encontrada.' })
    }

    return res.status(200).json(category)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar categoria.')
  }
}

export async function create(req, res) {
  const validation = categorySchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const category = await categoryService.createCategory(validation.data)
    return res.status(201).json(category)
  } catch (error) {
    return handleError(error, res, 'Erro ao criar categoria.')
  }
}

export async function update(req, res) {
  const validation = categorySchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const category = await categoryService.updateCategory(
      req.params.id,
      validation.data
    )

    return res.status(200).json(category)
  } catch (error) {
    return handleError(error, res, 'Erro ao atualizar categoria.')
  }
}

export async function reassign(req, res) {
  const validation = reassignSchema.safeParse(req.body ?? {})

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const result = await categoryService.deleteCategory(
      req.params.id,
      validation.data.targetId ?? null
    )

    return res.status(200).json(result)
  } catch (error) {
    return handleError(error, res, 'Erro ao excluir categoria.')
  }
}

export async function remove(req, res) {
  try {
    const result = await categoryService.deleteCategory(req.params.id)

    return res.status(200).json({
      message: 'Categoria excluída com sucesso.',
      ...result
    })
  } catch (error) {
    return handleError(error, res, 'Erro ao excluir categoria.')
  }
}
