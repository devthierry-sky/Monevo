import { z } from 'zod'

import {
  getAllInvestments,
  getInvestmentById,
  createInvestment,
  updateInvestment,
  deleteInvestment
} from '../services/investmentService.js'

const investmentTypes = [
  'Renda Fixa',
  'Renda Variável',
  'Fundos',
  'Cripto',
  'Outros investimentos'
]

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
}

const investmentSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(investmentTypes),
  institution: z.string().trim().optional().default(''),
  amount: z.number().positive(),
  date: z.string().refine(isValidDate, 'Data inválida.'),
  notes: z.string().max(2000).nullable().optional(),
  ticker: z.string().trim().toUpperCase().max(20).nullable().optional(),
  cdiPercent: z.number().min(0).max(2).nullable().optional(),
  quantity: z.number().min(0).max(999999999999).nullable().optional(),
  currentPrice: z.number().min(0).max(999999999999).nullable().optional()
})

const updateInvestmentSchema = investmentSchema.partial()

function handleError(res, error, operation) {
  console.error(`Erro ao ${operation} investimento:`, error)
  if (error.statusCode) {
    return res.status(error.statusCode).json({
     message: error.message
   })
  }

  if (error.code === 'P2025') {
    return res.status(404).json({
      message: 'Investimento não encontrado.'
    })
  }

  return res.status(500).json({
    message: `Erro interno ao ${operation} investimento.`
  })
}

// Listar investimentos
export async function listInvestments(req, res) {
  try {
    const investments = await getAllInvestments()

    return res.status(200).json(investments)
  } catch (error) {
    return handleError(res, error, 'listar')
  }
}

// Buscar investimento por ID
export async function showInvestment(req, res) {
  try {
    const { id } = req.params

    const investment = await getInvestmentById(id)

    if (!investment) {
      return res.status(404).json({
        message: 'Investimento não encontrado.'
      })
    }

    return res.status(200).json(investment)
  } catch (error) {
    return handleError(res, error, 'buscar')
  }
}

// Criar investimento
export async function storeInvestment(req, res) {
  try {
    const validation = investmentSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        message: 'Dados inválidos.',
        errors: validation.error.flatten().fieldErrors
      })
    }

    const investment = await createInvestment(validation.data)

    return res.status(201).json(investment)
  } catch (error) {
    return handleError(res, error, 'criar')
  }
}

// Atualizar investimento
export async function editInvestment(req, res) {
  try {
    const validation = updateInvestmentSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        message: 'Dados inválidos.',
        errors: validation.error.flatten().fieldErrors
      })
    }

    if (Object.keys(validation.data).length === 0) {
      return res.status(400).json({
        message: 'Informe pelo menos um campo para atualizar.'
      })
    }

    const { id } = req.params

    const investment = await updateInvestment(id, validation.data)

    return res.status(200).json(investment)
  } catch (error) {
    return handleError(res, error, 'atualizar')
  }
}

// Excluir investimento
export async function removeInvestment(req, res) {
  try {
    const { id } = req.params

    await deleteInvestment(id)

    return res.status(200).json({
      message: 'Investimento excluído com sucesso.'
    })
  } catch (error) {
    return handleError(res, error, 'excluir')
  }
}
