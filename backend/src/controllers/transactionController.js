import { z } from 'zod'
import * as transactionService from '../services/transactionService.js'

const dateSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}$/,
  'Data inválida. Use YYYY-MM-DD.'
).refine(value => {
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
}, 'Data inválida.')

const transactionSchema = z.object({
  description: z.string().trim().min(1).max(100),
  amount: z.union([
    z.string().regex(
      /^\d+(\.\d{1,2})?$/,
      'Valor inválido. Use o formato decimal.'
    ),
    z.number().finite().positive()
  ]).transform(value =>
    typeof value === 'number' ? value.toFixed(2) : value
  ).refine(
    value => Number(value) > 0,
    'O valor deve ser positivo.'
  ),
  type: z.enum(['income', 'expense', 'investment']),
  date: dateSchema,
  categoryId: z.string().uuid().nullable().optional(),
  notes: z.string().nullable().optional(),
  recurringBillId: z.string().uuid().nullable().optional(),
  recurringOccurrenceDate: dateSchema.nullable().optional()
})

function handleError(error, res, action) {
  if (error.message === 'INVALID_CATEGORY') {
    return res.status(400).json({
      error: 'Categoria inexistente ou incompatível com o tipo de movimentação.'
    })
  }

  if (error.code === 'P2025') {
    return res.status(404).json({
      error: 'Movimentação não encontrada.'
    })
  }

  if (error.code === 'P2003') {
    return res.status(400).json({
      error: 'Uma das referências informadas não existe.'
    })
  }

  console.error(error)
  return res.status(500).json({ error: action })
}

export async function getAll(req, res) {
  try {
    const transactions = await transactionService.getAllTransactions()
    return res.status(200).json(transactions)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar movimentações.')
  }
}

export async function getById(req, res) {
  try {
    const transaction = await transactionService.getTransactionById(req.params.id)

    if (!transaction) {
      return res.status(404).json({ error: 'Movimentação não encontrada.' })
    }

    return res.status(200).json(transaction)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar movimentação.')
  }
}

export async function create(req, res) {
  const validation = transactionSchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const transaction = await transactionService.createTransaction(validation.data)
    return res.status(201).json(transaction)
  } catch (error) {
    return handleError(error, res, 'Erro ao criar movimentação.')
  }
}

export async function update(req, res) {
  const validation = transactionSchema.safeParse(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: 'Dados inválidos.',
      details: validation.error.flatten()
    })
  }

  try {
    const transaction = await transactionService.updateTransaction(
      req.params.id,
      validation.data
    )

    return res.status(200).json(transaction)
  } catch (error) {
    return handleError(error, res, 'Erro ao atualizar movimentação.')
  }
}

export async function remove(req, res) {
  try {
    await transactionService.deleteTransaction(req.params.id)

    return res.status(200).json({
      message: 'Movimentação excluída com sucesso.'
    })
  } catch (error) {
    return handleError(error, res, 'Erro ao excluir movimentação.')
  }
}
