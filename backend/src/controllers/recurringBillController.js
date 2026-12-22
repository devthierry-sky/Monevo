import { z } from 'zod'
import * as recurringBillService from '../services/recurringBillService.js'

const dateSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}$/,
  'Use o formato YYYY-MM-DD.'
).refine(value => {
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
}, 'Data inválida.')

const amountSchema = z.union([
  z.string().regex(/^\d+(\.\d{1,2})?$/),
  z.number().finite().positive()
]).transform(value =>
  typeof value === 'number' ? value.toFixed(2) : value
).refine(value => Number(value) > 0, 'O valor deve ser positivo.')

const recurringBillSchema = z.object({
  description: z.string().trim().min(1).max(100),
  amount: amountSchema,
  amountMode: z.enum(['fixed', 'variable']).default('fixed'),
  categoryId: z.string().uuid().nullable().optional(),
  dueDay: z.number().int().min(1).max(31),
  frequency: z.enum([
    'weekly',
    'biweekly',
    'monthly',
    'quarterly',
    'semiannual',
    'yearly'
  ]),
  startDate: dateSchema,
  endDate: dateSchema.nullable().optional(),
  legacyStatusMigrated: z.boolean().optional()
}).refine(data => {
  return !data.endDate || data.endDate >= data.startDate
}, {
  message: 'A data final não pode ser anterior à data inicial.',
  path: ['endDate']
})

function handleError(error, res, action) {
  if (error.message === 'INVALID_CATEGORY') {
    return res.status(400).json({
      error: 'Categoria inexistente ou incompatível. Contas recorrentes precisam de uma categoria de despesa.'
    })
  }

  if (error.message === 'INVALID_OCCURRENCE_DATE') {
    return res.status(400).json({
      error: 'A data da ocorrência está fora do período da conta recorrente.'
    })
  }

  if (error.message === 'BILL_NOT_VARIABLE') {
    return res.status(400).json({
      error: 'Somente contas com valor variável permitem alterar o valor de uma ocorrência.'
    })
  }

  if (error.message === 'INVALID_OCCURRENCE_AMOUNT') {
    return res.status(400).json({
      error: 'O valor da ocorrência deve ser positivo.'
    })
  }

  if (error.code === 'P2002') {
    return res.status(409).json({
      error: 'Esta ocorrência já possui uma movimentação vinculada.'
    })
  }

  if (error.code === 'P2034') {
    return res.status(409).json({
      error: 'Conflito ao processar a ocorrência. Tente novamente.'
    })
  }

  if (error.message === 'BILL_NOT_FOUND' || error.code === 'P2025') {
    return res.status(404).json({
      error: 'Conta recorrente não encontrada.'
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

function validate(schema, body, res) {
  const result = schema.safeParse(body)

  if (!result.success) {
    res.status(400).json({
      error: 'Dados inválidos.',
      details: result.error.flatten()
    })
    return null
  }

  return result.data
}

export async function getAll(req, res) {
  try {
    const bills = await recurringBillService.getAllRecurringBills()
    return res.status(200).json(bills)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar contas recorrentes.')
  }
}

export async function getById(req, res) {
  try {
    const bill = await recurringBillService.getRecurringBillById(req.params.id)

    if (!bill) {
      return res.status(404).json({
        error: 'Conta recorrente não encontrada.'
      })
    }

    return res.status(200).json(bill)
  } catch (error) {
    return handleError(error, res, 'Erro ao buscar conta recorrente.')
  }
}

export async function create(req, res) {
  const data = validate(recurringBillSchema, req.body, res)
  if (!data) return

  try {
    const bill = await recurringBillService.createRecurringBill(data)
    return res.status(201).json(bill)
  } catch (error) {
    return handleError(error, res, 'Erro ao criar conta recorrente.')
  }
}

export async function update(req, res) {
  const data = validate(recurringBillSchema, req.body, res)
  if (!data) return

  try {
    const bill = await recurringBillService.updateRecurringBill(
      req.params.id,
      data
    )

    return res.status(200).json(bill)
  } catch (error) {
    return handleError(error, res, 'Erro ao atualizar conta recorrente.')
  }
}

export async function remove(req, res) {
  try {
    const result = await recurringBillService.deleteRecurringBill(req.params.id)
    return res.status(200).json(result)
  } catch (error) {
    return handleError(error, res, 'Erro ao excluir conta recorrente.')
  }
}

export async function markPaid(req, res) {
  const date = dateSchema.safeParse(req.params.date)

  if (!date.success) {
    return res.status(400).json({ error: 'Data da ocorrência inválida.' })
  }

  try {
    const result = await recurringBillService.markOccurrencePaid(
      req.params.id,
      date.data
    )

    return res.status(200).json(result)
  } catch (error) {
    return handleError(error, res, 'Erro ao marcar ocorrência como paga.')
  }
}

export async function markUnpaid(req, res) {
  const date = dateSchema.safeParse(req.params.date)

  if (!date.success) {
    return res.status(400).json({ error: 'Data da ocorrência inválida.' })
  }

  try {
    const result = await recurringBillService.markOccurrenceUnpaid(
      req.params.id,
      date.data
    )

    return res.status(200).json(result)
  } catch (error) {
    return handleError(error, res, 'Erro ao marcar ocorrência como pendente.')
  }
}

export async function updateOccurrenceAmount(req, res) {
  const date = dateSchema.safeParse(req.params.date)

  if (!date.success) {
    return res.status(400).json({ error: 'Data da ocorrência inválida.' })
  }

  const amount = amountSchema.safeParse(req.body.amount)

  if (!amount.success) {
    return res.status(400).json({
      error: 'Informe um valor positivo com até duas casas decimais.'
    })
  }

  try {
    const result = await recurringBillService.setOccurrenceAmount(
      req.params.id,
      date.data,
      amount.data
    )

    return res.status(200).json(result)
  } catch (error) {
    return handleError(error, res, 'Erro ao atualizar valor da ocorrência.')
  }
}