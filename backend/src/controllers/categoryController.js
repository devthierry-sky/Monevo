import { z } from 'zod'
import * as categoryService from '../services/categoryService.js'

const categorySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').max(50),
  type: z.enum(['income', 'expense', 'investment']),
  icon: z.string().nullable().optional(),
  color: z.string().nullable().optional()
})

export async function getAll(req, res) {
  try {
    const categories = await categoryService.getAllCategories()
    return res.status(200).json(categories)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao buscar categorias.' })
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
    console.error(error)
    return res.status(500).json({ error: 'Erro ao buscar categoria.' })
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
    console.error(error)
    return res.status(500).json({ error: 'Erro ao criar categoria.' })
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
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Categoria não encontrada.' })
    }

    console.error(error)
    return res.status(500).json({ error: 'Erro ao atualizar categoria.' })
  }
}

export async function remove(req, res) {
  try {
    await categoryService.deleteCategory(req.params.id)

    return res.status(200).json({
      message: 'Categoria excluída com sucesso.'
    })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Categoria não encontrada.' })
    }

    console.error(error)
    return res.status(500).json({ error: 'Erro ao excluir categoria.' })
  }
}
