import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { formatDateOnly } from '../lib/dates.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MONTH_YEAR_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const MAX_RECORDS_PER_ENTITY = 20000

export class MaintenanceError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message)
    this.name = 'MaintenanceError'
    this.statusCode = statusCode
    this.details = details
  }
}

const formatDate = formatDateOnly
const toNumber = value => (value === null || value === undefined ? null : Number(value))

function toDate(value) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null
}

function toTimestamp(value) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

const dateString = z.string().regex(DATE_PATTERN, 'Data deve usar YYYY-MM-DD.').refine(
  value => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  },
  'Data inválida.'
)

const isValidDateString = value => {
  if (!DATE_PATTERN.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const monthYearString = z.string().regex(MONTH_YEAR_PATTERN, 'Mês deve usar YYYY-MM.')

const amountValue = z
  .union([z.number().finite(), z.string().trim().min(1)])
  .transform(value => (typeof value === 'number' ? value : Number(value.replace(',', '.'))))
  .refine(value => Number.isFinite(value), 'Valor inválido.')

const positiveAmount = amountValue.refine(value => value > 0, 'O valor deve ser positivo.')
const nonNegativeAmount = amountValue.refine(value => value >= 0, 'O valor não pode ser negativo.')

const optionalId = z.string().trim().min(1).max(100).optional()
const timestamp = z.string().optional()
const nullableText = z.string().max(2000).nullable().optional()
const nullableId = z.string().max(100).nullable().optional()
const nullableNumber = z.union([z.number().finite(), z.string()]).nullable().optional()
  .transform(value => {
    if (value === null || value === undefined || value === '') return null
    const number = Number(value)
    return Number.isFinite(number) ? number : null
  })

const categorySchema = z.object({
  id: optionalId,
  name: z.string().trim().min(1).max(50),
  type: z.enum(['income', 'expense', 'investment']),
  icon: nullableText,
  color: nullableText,
  createdAt: timestamp,
  updatedAt: timestamp
})

const investmentSchema = z.object({
  id: optionalId,
  name: z.string().trim().min(1).max(100),
  type: z.string().trim().min(1).max(100),
  institution: z.string().trim().optional().default(''),
  amount: positiveAmount,
  date: dateString,
  notes: nullableText,
  ticker: nullableText,
  cdiPercent: nullableNumber,
  quantity: nullableNumber,
  currentPrice: nullableNumber,
  createdAt: timestamp,
  updatedAt: timestamp
})

const recurringBillSchema = z.object({
  id: optionalId,
  description: z.string().trim().min(1).max(100),
  amount: positiveAmount,
  amountMode: z.enum(['fixed', 'variable']).default('fixed'),
  categoryId: nullableId,
  dueDay: z.number().int().min(1).max(31),
  frequency: z.enum(['weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'yearly']),
  startDate: dateString,
  endDate: dateString.nullable().optional(),
  paidOccurrences: z.array(dateString).optional().default([])
    .transform(values => [...new Set(values)].sort()),
  occurrenceAmounts: z.record(z.string(), z.number().finite().positive())
    .refine(
      values => Object.keys(values).every(isValidDateString),
      'As chaves de occurrenceAmounts devem ser datas YYYY-MM-DD.'
    )
    .optional()
    .default({}),
  legacyStatusMigrated: z.boolean().optional().default(false),
  createdAt: timestamp,
  updatedAt: timestamp
}).refine(data => !data.endDate || data.endDate >= data.startDate, {
  message: 'A data final não pode ser anterior à data inicial.',
  path: ['endDate']
})

const transactionSchema = z.object({
  id: optionalId,
  description: z.string().trim().min(1).max(100),
  amount: positiveAmount,
  type: z.enum(['income', 'expense', 'investment']),
  date: dateString,
  categoryId: nullableId,
  notes: nullableText,
  recurringBillId: nullableId,
  recurringOccurrenceDate: dateString.nullable().optional(),
  investmentId: nullableId,
  createdAt: timestamp,
  updatedAt: timestamp
})

const budgetSchema = z.object({
  id: optionalId,
  monthYear: monthYearString,
  categoryId: nullableId,
  limit: positiveAmount,
  createdAt: timestamp,
  updatedAt: timestamp
})

const goalSchema = z.object({
  id: optionalId,
  name: z.string().trim().min(1).max(100),
  targetAmount: positiveAmount,
  currentAmount: nonNegativeAmount.optional(),
  deadline: dateString,
  categoryId: nullableId,
  createdAt: timestamp,
  updatedAt: timestamp
})

const occurrenceSchema = z.object({
  id: optionalId,
  recurringBillId: z.string().trim().min(1).max(100),
  dueDate: dateString,
  amount: positiveAmount,
  isPaid: z.boolean().optional().default(false),
  paidAt: z.string().nullable().optional(),
  transactionId: nullableId,
  createdAt: timestamp,
  updatedAt: timestamp
})

const entityList = schema => z.array(schema).max(MAX_RECORDS_PER_ENTITY).optional().default([])

const importDataSchema = z.object({
  categories: entityList(categorySchema),
  investments: entityList(investmentSchema),
  recurringBills: entityList(recurringBillSchema),
  recurringBillOccurrences: entityList(occurrenceSchema),
  transactions: entityList(transactionSchema),
  budgets: entityList(budgetSchema),
  goals: entityList(goalSchema)
})

const importSchema = z.object({
  mode: z.enum(['merge', 'replace']).optional().default('merge'),
  confirmation: z.string().optional(),
  data: importDataSchema
})

export function validateImportPayload(body) {
  const candidate = body?.data
    ? body
    : { mode: body?.mode, confirmation: body?.confirmation, data: body }

  const result = importSchema.safeParse(candidate)

  if (!result.success) {
    throw new MaintenanceError(
      'Backup inválido.',
      400,
      result.error.flatten()
    )
  }

  const parsed = result.data
  const entities = ['categories', 'investments', 'recurringBills', 'recurringBillOccurrences', 'transactions', 'budgets', 'goals']
  let total = 0

  for (const entity of entities) {
    const seen = new Set()

    for (const record of parsed.data[entity]) {
      total += 1

      if (record.id && seen.has(record.id)) {
        throw new MaintenanceError(
          `ID duplicado em ${entity}: ${record.id}. Corrija o backup antes de importar.`,
          400
        )
      }

      if (record.id) seen.add(record.id)
    }
  }

  const occurrenceKeys = new Set()
  for (const occurrence of parsed.data.recurringBillOccurrences) {
    const key = `${occurrence.recurringBillId}|${occurrence.dueDate}`
    if (occurrenceKeys.has(key)) {
      throw new MaintenanceError(
        `Ocorrência duplicada para a conta ${occurrence.recurringBillId} na data ${occurrence.dueDate}.`,
        400
      )
    }
    occurrenceKeys.add(key)
  }

  // Substituir com payload vazio apagaria tudo sem restaurar nada.
  if (parsed.mode === 'replace' && total === 0) {
    throw new MaintenanceError(
      'Backup vazio: a substituição apagaria todos os dados sem importar nenhum registro. Use o reset explícito se essa for a intenção.',
      400
    )
  }

  return parsed
}

function serializeCategory(category) {
  return { ...category }
}

function serializeInvestment(investment) {
  return {
    ...investment,
    amount: Number(investment.amount),
    date: formatDate(investment.date),
    cdiPercent: toNumber(investment.cdiPercent),
    quantity: toNumber(investment.quantity),
    currentPrice: toNumber(investment.currentPrice)
  }
}

function serializeRecurringBill(bill) {
  const {
    paidOccurrences,
    occurrenceAmounts,
    legacyStatusMigrated,
    ...rest
  } = bill

  return {
    ...rest,
    amount: Number(bill.amount),
    startDate: formatDate(bill.startDate),
    endDate: formatDate(bill.endDate)
  }
}

function serializeTransaction(transaction) {
  return {
    ...transaction,
    amount: Number(transaction.amount),
    date: formatDate(transaction.date),
    recurringOccurrenceDate: formatDate(transaction.recurringOccurrenceDate)
  }
}

function serializeBudget(budget) {
  return { ...budget, limit: Number(budget.limit) }
}

function serializeGoal(goal) {
  return {
    ...goal,
    targetAmount: Number(goal.targetAmount),
    currentAmount: Number(goal.currentAmount),
    deadline: formatDate(goal.deadline)
  }
}

export async function exportSnapshot(client = prisma) {
  // Sequencial: dentro de uma transação interativa o Prisma usa uma única
  // conexão e não suporta consultas concorrentes.
  const categories = await client.category.findMany({ orderBy: { name: 'asc' } })
  const investments = await client.investment.findMany({ orderBy: { createdAt: 'asc' } })
  const recurringBills = await client.recurringBill.findMany({ orderBy: { createdAt: 'asc' } })
  const recurringBillOccurrences = await client.recurringBillOccurrence.findMany({
    orderBy: [{ recurringBillId: 'asc' }, { dueDate: 'asc' }]
  })
  const transactions = await client.transaction.findMany({ orderBy: { date: 'asc' } })
  const budgets = await client.budget.findMany({ orderBy: [{ monthYear: 'asc' }, { createdAt: 'asc' }] })
  const goals = await client.goal.findMany({ orderBy: { createdAt: 'asc' } })

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.map(serializeCategory),
    investments: investments.map(serializeInvestment),
    recurringBills: recurringBills.map(serializeRecurringBill),
    recurringBillOccurrences: recurringBillOccurrences.map(serializeOccurrence),
    transactions: transactions.map(serializeTransaction),
    budgets: budgets.map(serializeBudget),
    goals: goals.map(serializeGoal)
  }
}

function serializeOccurrence(occurrence) {
  return {
    ...occurrence,
    dueDate: formatDate(occurrence.dueDate),
    amount: Number(occurrence.amount),
    paidAt: occurrence.paidAt ? occurrence.paidAt.toISOString() : null
  }
}

async function clearAll(tx) {
  // Reset/restauração explícitos: apaga tudo em ordem segura de FKs.
  const transactions = await tx.transaction.deleteMany()
  const recurringBillOccurrences = await tx.recurringBillOccurrence.deleteMany()
  const recurringBills = await tx.recurringBill.deleteMany()
  const budgets = await tx.budget.deleteMany()
  const goals = await tx.goal.deleteMany()
  const investments = await tx.investment.deleteMany()
  const categories = await tx.category.deleteMany()

  return {
    transactions: transactions.count,
    recurringBillOccurrences: recurringBillOccurrences.count,
    recurringBills: recurringBills.count,
    budgets: budgets.count,
    goals: goals.count,
    investments: investments.count,
    categories: categories.count
  }
}

const pushWarning = (warnings, message) => {
  if (warnings.length < 200) warnings.push(message)
}

function createCounter() {
  return { created: 0, reused: 0, skipped: 0 }
}

export async function importSnapshot(input, options = {}) {
  const { mode, confirmation, data } = input

  if (mode === 'replace' && confirmation !== 'SUBSTITUIR') {
    throw new MaintenanceError(
      'Para substituir todos os dados confirme digitando SUBSTITUIR.',
      400
    )
  }

  const run = async tx => {
    const cleared = mode === 'replace' ? await clearAll(tx) : null
    const warnings = []
    const report = {
      mode,
      cleared,
      categories: createCounter(),
      investments: createCounter(),
      recurringBills: createCounter(),
      recurringBillOccurrences: createCounter(),
      transactions: createCounter(),
      budgets: createCounter(),
      goals: createCounter(),
      warnings
    }

    const categoryMap = new Map()
    const categoryTypes = new Map()
    const investmentMap = new Map()
    const recurringBillMap = new Map()

    for (const [index, category] of data.categories.entries()) {
      const sourceKey = category.id ?? `category-${index}`
      let existing = category.id
        ? await tx.category.findUnique({ where: { id: category.id } })
        : null

      if (existing && (existing.type !== category.type ||
        existing.name.toLocaleLowerCase('pt-BR') !== category.name.toLocaleLowerCase('pt-BR'))) {
        pushWarning(warnings, `Categoria ${category.id} já existe com nome/tipo diferentes; mantida a versão do servidor.`)
      }

      if (!existing) {
        existing = await tx.category.findFirst({
          where: {
            type: category.type,
            name: { equals: category.name, mode: 'insensitive' }
          }
        })
      }

      if (existing) {
        report.categories.reused += 1
      } else {
        existing = await tx.category.create({
          data: {
            ...(category.id ? { id: category.id } : {}),
            name: category.name,
            type: category.type,
            icon: category.icon ?? null,
            color: category.color ?? null,
            ...(toTimestamp(category.createdAt) ? { createdAt: toTimestamp(category.createdAt) } : {}),
            ...(toTimestamp(category.updatedAt) ? { updatedAt: toTimestamp(category.updatedAt) } : {})
          }
        })
        report.categories.created += 1
      }

      categoryMap.set(sourceKey, existing.id)
      if (category.id) categoryMap.set(category.id, existing.id)
      categoryTypes.set(existing.id, existing.type)
    }

    for (const [index, investment] of data.investments.entries()) {
      const sourceKey = investment.id ?? `investment-${index}`
      let existing = investment.id
        ? await tx.investment.findUnique({ where: { id: investment.id } })
        : null

      if (!existing) {
        existing = await tx.investment.findFirst({
          where: {
            type: investment.type,
            name: { equals: investment.name, mode: 'insensitive' }
          }
        })
      }

      if (existing) {
        report.investments.reused += 1
      } else {
        existing = await tx.investment.create({
          data: {
            ...(investment.id ? { id: investment.id } : {}),
            name: investment.name,
            type: investment.type,
            institution: investment.institution ?? '',
            amount: investment.amount,
            date: toDate(investment.date),
            notes: investment.notes ?? null,
            ticker: investment.ticker ?? null,
            cdiPercent: investment.cdiPercent ?? null,
            quantity: investment.quantity ?? null,
            currentPrice: investment.currentPrice ?? null,
            ...(toTimestamp(investment.createdAt) ? { createdAt: toTimestamp(investment.createdAt) } : {}),
            ...(toTimestamp(investment.updatedAt) ? { updatedAt: toTimestamp(investment.updatedAt) } : {})
          }
        })
        report.investments.created += 1
      }

      investmentMap.set(sourceKey, existing.id)
      if (investment.id) investmentMap.set(investment.id, existing.id)
    }

    for (const [index, bill] of data.recurringBills.entries()) {
      const sourceKey = bill.id ?? `bill-${index}`
      let categoryId = bill.categoryId
        ? categoryMap.get(bill.categoryId) ?? null
        : null

      if (bill.categoryId && !categoryId) {
        pushWarning(warnings, `Conta recorrente ${bill.description}: categoria ${bill.categoryId} não encontrada; ficou sem categoria.`)
      }

      if (categoryId) {
        const categoryType = categoryTypes.get(categoryId)
        if (categoryType && categoryType !== 'expense') {
          pushWarning(warnings, `Conta recorrente ${bill.description}: a categoria não é de despesa; ficou sem categoria.`)
          categoryId = null
        }
      }

      let existing = bill.id
        ? await tx.recurringBill.findUnique({ where: { id: bill.id } })
        : null

      if (!existing) {
        existing = await tx.recurringBill.findFirst({
          where: {
            description: bill.description,
            startDate: toDate(bill.startDate),
            frequency: bill.frequency,
            dueDay: bill.dueDay
          }
        })
      }

      if (existing) {
        report.recurringBills.reused += 1
      } else {
        existing = await tx.recurringBill.create({
          data: {
            ...(bill.id ? { id: bill.id } : {}),
            description: bill.description,
            amount: bill.amount,
            amountMode: bill.amountMode,
            categoryId,
            dueDay: bill.dueDay,
            frequency: bill.frequency,
            startDate: toDate(bill.startDate),
            endDate: bill.endDate ? toDate(bill.endDate) : null,
            legacyStatusMigrated: bill.legacyStatusMigrated,
            ...(toTimestamp(bill.createdAt) ? { createdAt: toTimestamp(bill.createdAt) } : {}),
            ...(toTimestamp(bill.updatedAt) ? { updatedAt: toTimestamp(bill.updatedAt) } : {})
          }
        })
        report.recurringBills.created += 1
      }

      recurringBillMap.set(sourceKey, existing.id)
      if (bill.id) recurringBillMap.set(bill.id, existing.id)
    }

    async function upsertOccurrence({
      id,
      billId,
      dueDate,
      amount,
      isPaid,
      paidAt,
      createdAt,
      updatedAt
    }) {
      const where = {
        recurringBillId_dueDate: { recurringBillId: billId, dueDate: toDate(dueDate) }
      }
      const existing = await tx.recurringBillOccurrence.findUnique({ where })

      if (existing) {
        await tx.recurringBillOccurrence.update({
          where: { id: existing.id },
          data: {
            isPaid: existing.isPaid || Boolean(isPaid),
            paidAt: existing.paidAt ?? (isPaid ? toTimestamp(paidAt) ?? new Date() : null),
            amount: existing.isPaid ? existing.amount : amount
          }
        })
        report.recurringBillOccurrences.reused += 1
        return existing.id
      }

      const created = await tx.recurringBillOccurrence.create({
        data: {
          ...(id ? { id } : {}),
          recurringBillId: billId,
          dueDate: toDate(dueDate),
          amount,
          isPaid: Boolean(isPaid),
          paidAt: isPaid ? toTimestamp(paidAt) ?? new Date() : null,
          ...(toTimestamp(createdAt) ? { createdAt: toTimestamp(createdAt) } : {}),
          ...(toTimestamp(updatedAt) ? { updatedAt: toTimestamp(updatedAt) } : {})
        }
      })
      report.recurringBillOccurrences.created += 1
      return created.id
    }

    const billsWithExplicitOccurrences = new Set(
      data.recurringBillOccurrences
        .map(occurrence => occurrence.recurringBillId)
        .filter(Boolean)
    )

    for (const occurrence of data.recurringBillOccurrences) {
      const billId = recurringBillMap.get(occurrence.recurringBillId)

      if (!billId) {
        pushWarning(warnings, `Ocorrência ${occurrence.dueDate}: conta recorrente não encontrada; ignorada.`)
        continue
      }

      await upsertOccurrence({
        id: occurrence.id,
        billId,
        dueDate: occurrence.dueDate,
        amount: occurrence.amount,
        isPaid: occurrence.isPaid,
        paidAt: occurrence.paidAt,
        createdAt: occurrence.createdAt,
        updatedAt: occurrence.updatedAt
      })
    }

    // Backups/migrações antigos trazem apenas paidOccurrences/occurrenceAmounts.
    for (const [index, bill] of data.recurringBills.entries()) {
      const sourceKey = bill.id ?? `bill-${index}`
      if (billsWithExplicitOccurrences.has(sourceKey)) continue
      if (bill.id && billsWithExplicitOccurrences.has(bill.id)) continue

      const billId = recurringBillMap.get(sourceKey)
      if (!billId) continue

      const paid = new Set(Array.isArray(bill.paidOccurrences) ? bill.paidOccurrences : [])
      const amounts = bill.occurrenceAmounts ?? {}
      const dates = new Set([...paid, ...Object.keys(amounts)])

      for (const dueDate of dates) {
        if (!isValidDateString(dueDate)) {
          pushWarning(warnings, `Ocorrência ${dueDate}: data inválida; ignorada.`)
          continue
        }

        const amount = Number(amounts[dueDate] ?? bill.amount)
        if (!(amount > 0)) {
          pushWarning(warnings, `Ocorrência ${dueDate}: valor inválido; ignorada.`)
          continue
        }

        await upsertOccurrence({
          billId,
          dueDate,
          amount,
          isPaid: paid.has(dueDate),
          paidAt: paid.has(dueDate) ? bill.updatedAt : null
        })
      }
    }

    for (const transaction of data.transactions) {
      if (transaction.id) {
        const existing = await tx.transaction.findUnique({ where: { id: transaction.id } })
        if (existing) {
          report.transactions.skipped += 1
          continue
        }
      }

      const categoryId = transaction.categoryId
        ? categoryMap.get(transaction.categoryId) ?? null
        : null
      const recurringBillId = transaction.recurringBillId
        ? recurringBillMap.get(transaction.recurringBillId) ?? null
        : null
      const investmentId = transaction.investmentId
        ? investmentMap.get(transaction.investmentId) ?? null
        : null

      if (transaction.categoryId && !categoryId) {
        pushWarning(warnings, `Movimentação ${transaction.description}: categoria não encontrada; ficou sem categoria.`)
      }
      if (transaction.recurringBillId && !recurringBillId) {
        pushWarning(warnings, `Movimentação ${transaction.description}: conta recorrente não encontrada; vínculo removido.`)
      }
      if (transaction.investmentId && !investmentId) {
        pushWarning(warnings, `Movimentação ${transaction.description}: investimento não encontrado; vínculo removido.`)
      }

      let finalCategoryId = categoryId
      if (categoryId) {
        const categoryType = categoryTypes.get(categoryId)
        if (categoryType && categoryType !== transaction.type) {
          pushWarning(warnings, `Movimentação ${transaction.description}: categoria de tipo incompatível; ficou sem categoria.`)
          finalCategoryId = null
        }
      }

      let finalRecurringBillId = recurringBillId
      let finalOccurrenceDate = transaction.recurringOccurrenceDate
        ? toDate(transaction.recurringOccurrenceDate)
        : null

      if (Boolean(finalRecurringBillId) !== Boolean(finalOccurrenceDate)) {
        pushWarning(warnings, `Movimentação ${transaction.description}: vínculo de ocorrência incompleto; vínculo removido.`)
        finalRecurringBillId = null
        finalOccurrenceDate = null
      }

      let finalInvestmentId = investmentId
      if (finalInvestmentId && transaction.type !== 'investment') {
        pushWarning(warnings, `Movimentação ${transaction.description}: aporte só pode ser vinculado a investimento; vínculo removido.`)
        finalInvestmentId = null
      }

      // Evita P2002 quando a mesma ocorrência já tem movimentação no servidor
      // com outro ID (backup antigo, outra máquina etc.).
      if (finalRecurringBillId && finalOccurrenceDate) {
        const existingOccurrenceTransaction = await tx.transaction.findFirst({
          where: {
            recurringBillId: finalRecurringBillId,
            recurringOccurrenceDate: finalOccurrenceDate
          }
        })

        if (existingOccurrenceTransaction) {
          pushWarning(warnings, `Movimentação ${transaction.description}: já existe uma movimentação para esta ocorrência; registro ignorado.`)
          report.transactions.skipped += 1
          continue
        }
      }

      await tx.transaction.create({
        data: {
          ...(transaction.id ? { id: transaction.id } : {}),
          description: transaction.description,
          amount: transaction.amount,
          type: transaction.type,
          date: toDate(transaction.date),
          categoryId: finalCategoryId,
          notes: transaction.notes ?? null,
          recurringBillId: finalRecurringBillId,
          recurringOccurrenceDate: finalOccurrenceDate,
          investmentId: finalInvestmentId,
          ...(toTimestamp(transaction.createdAt) ? { createdAt: toTimestamp(transaction.createdAt) } : {}),
          ...(toTimestamp(transaction.updatedAt) ? { updatedAt: toTimestamp(transaction.updatedAt) } : {})
        }
      })
      report.transactions.created += 1
    }

    // Reconcilia ocorrências pagas com suas movimentações (histórico nunca é apagado).
    const occurrencesToLink = await tx.recurringBillOccurrence.findMany({
      where: { isPaid: true, transactionId: null }
    })

    for (const occurrence of occurrencesToLink) {
      const linked = await tx.transaction.findFirst({
        where: {
          recurringBillId: occurrence.recurringBillId,
          recurringOccurrenceDate: occurrence.dueDate
        }
      })

      if (linked) {
        await tx.recurringBillOccurrence.update({
          where: { id: occurrence.id },
          data: { transactionId: linked.id, amount: linked.amount }
        })
      } else {
        pushWarning(
          warnings,
          `Ocorrência paga em ${formatDate(occurrence.dueDate)} sem movimentação correspondente; histórico mantido.`
        )
      }
    }

    for (const budget of data.budgets) {
      let categoryId = budget.categoryId
        ? categoryMap.get(budget.categoryId) ?? null
        : null

      if (categoryId) {
        const categoryType = categoryTypes.get(categoryId)
        if (categoryType && categoryType !== 'expense') {
          pushWarning(warnings, `Orçamento ${budget.monthYear}: a categoria não é de despesa; ficou sem categoria.`)
          categoryId = null
        }
      }

      let existing = budget.id
        ? await tx.budget.findUnique({ where: { id: budget.id } })
        : null

      if (!existing && categoryId) {
        existing = await tx.budget.findFirst({
          where: { monthYear: budget.monthYear, categoryId }
        })
      }

      if (existing) {
        report.budgets.reused += 1
      } else {
        await tx.budget.create({
          data: {
            ...(budget.id ? { id: budget.id } : {}),
            monthYear: budget.monthYear,
            categoryId,
            limit: budget.limit,
            ...(toTimestamp(budget.createdAt) ? { createdAt: toTimestamp(budget.createdAt) } : {}),
            ...(toTimestamp(budget.updatedAt) ? { updatedAt: toTimestamp(budget.updatedAt) } : {})
          }
        })
        report.budgets.created += 1
      }
    }

    for (const goal of data.goals) {
      const categoryId = goal.categoryId
        ? categoryMap.get(goal.categoryId) ?? null
        : null

      let existing = goal.id
        ? await tx.goal.findUnique({ where: { id: goal.id } })
        : null

      if (!existing) {
        existing = await tx.goal.findFirst({
          where: { name: goal.name, deadline: toDate(goal.deadline) }
        })
      }

      if (existing) {
        report.goals.reused += 1
      } else {
        await tx.goal.create({
          data: {
            ...(goal.id ? { id: goal.id } : {}),
            name: goal.name,
            targetAmount: goal.targetAmount,
            currentAmount: goal.currentAmount ?? 0,
            deadline: toDate(goal.deadline),
            categoryId,
            ...(toTimestamp(goal.createdAt) ? { createdAt: toTimestamp(goal.createdAt) } : {}),
            ...(toTimestamp(goal.updatedAt) ? { updatedAt: toTimestamp(goal.updatedAt) } : {})
          }
        })
        report.goals.created += 1
      }
    }

    const createdTotal = [
      'categories',
      'investments',
      'recurringBills',
      'recurringBillOccurrences',
      'transactions',
      'budgets',
      'goals'
    ].reduce((sum, entity) => sum + report[entity].created, 0)

    // Um replace que não conseguiria importar nada apagaria tudo em vão.
    // Lançar aqui desfaz a limpeza (rollback da transação).
    if (mode === 'replace' && createdTotal === 0) {
      throw new MaintenanceError(
        'Nada pôde ser importado do backup; a substituição foi cancelada e os dados atuais foram mantidos.',
        400
      )
    }

    return report
  }

  // Testes de replace/reset podem passar uma transação externa que será
  // revertida ao final, sem tocar no banco real de forma persistente.
  return options.client
    ? run(options.client)
    : prisma.$transaction(run, { timeout: 60000, maxWait: 10000 })
}

export async function resetAllData(options = {}) {
  if (options.client) return clearAll(options.client)
  return prisma.$transaction(async tx => clearAll(tx), { timeout: 30000 })
}
