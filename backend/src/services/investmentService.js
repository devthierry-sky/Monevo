
import { prisma } from '../lib/prisma.js'
import { formatDateOnly } from '../lib/dates.js'

const toNumber = value => value === null || value === undefined
  ? null
  : Number(value)

// Decimal e Date não sobrevivem ao JSON com a mesma semântica do frontend:
// valores viram Number (sem perder centavos) e datas viram YYYY-MM-DD.
function serializeInvestment(investment) {
  if (!investment) return null

  return {
    ...investment,
    amount: Number(investment.amount),
    date: formatDateOnly(investment.date),
    cdiPercent: toNumber(investment.cdiPercent),
    quantity: toNumber(investment.quantity),
    currentPrice: toNumber(investment.currentPrice)
  }
}

// Listar todos os investimentos
export async function getAllInvestments() {
  const investments = await prisma.investment.findMany({
    orderBy: {
      createdAt: 'desc'
    }
  })

  return investments.map(serializeInvestment)
}

// Buscar investimento por ID
export async function getInvestmentById(id) {
  const investment = await prisma.investment.findUnique({
    where: {
      id
    }
  })

  return serializeInvestment(investment)
}

// Criar investimento
export async function createInvestment(data) {
  const name = data.name.trim()

  const existing = await prisma.investment.findFirst({
    where: {
      type: data.type,
      name: {
        equals: name,
        mode: 'insensitive'
      }
    }
  })

  if (existing) {
    throw createDuplicateError()
  }

  const investment = await prisma.investment.create({
    data: {
      name,
      type: data.type,
      institution: data.institution ?? '',
      amount: data.amount,
      date: new Date(`${data.date}T00:00:00.000Z`),
      notes: data.notes ?? null,
      ticker: data.ticker ?? null,
      cdiPercent: data.cdiPercent ?? null,
      quantity: data.quantity ?? null,
      currentPrice: data.currentPrice ?? null
    }
  })

  return serializeInvestment(investment)
}

function createDuplicateError() {
  const error = new Error(
    'Já existe um investimento com esse nome e essa classe.'
  )

  error.statusCode = 409

  return error
}

// Atualizar investimento
export async function updateInvestment(id, data) {
  const current = await prisma.investment.findUnique({
    where: { id }
  })

  if (!current) {
    return prisma.investment.update({
      where: { id },
      data
    })
  }

  const name = (data.name ?? current.name).trim()
  const type = data.type ?? current.type

  const existing = await prisma.investment.findFirst({
    where: {
      id: { not: id },
      type,
      name: {
        equals: name,
        mode: 'insensitive'
      }
    }
  })

  if (existing) {
    throw createDuplicateError()
  }

  const investment = await prisma.investment.update({
    where: { id },
    data: {
      ...data,
      name,
      ...(data.date && {
        date: new Date(`${data.date}T00:00:00.000Z`)
      })
    }
  })

  return serializeInvestment(investment)
}

// Excluir investimento
export async function deleteInvestment(id) {
  return prisma.investment.delete({
    where: {
      id
    }
  })
}