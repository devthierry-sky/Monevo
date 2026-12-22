import { apiClient } from './api/apiClient.js'
import { calculations } from './calculations.js'
import {
  addRecurringPeriod,
  generateOccurrences,
  getBillOccurrences,
  getNextOccurrenceForBill,
  getUpcomingOccurrences,
  normalizeRecurringBill,
  toDateOnlyString
} from './recurringOccurrences.js'

const asList = value => (Array.isArray(value) ? value : [])

const dateOnly = value => {
  if (!value) return null
  const text = String(value)
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text
}

const normalizeTransaction = transaction => {
  if (!transaction) return null
  return {
    ...transaction,
    amount: Number(transaction.amount),
    date: dateOnly(transaction.date),
    recurringOccurrenceDate: transaction.recurringOccurrenceDate
      ? dateOnly(transaction.recurringOccurrenceDate)
      : null
  }
}

const normalizeCategory = category => (category ? { ...category } : null)

const normalizeBudget = budget => (budget ? { ...budget, limit: Number(budget.limit) } : null)

const normalizeGoal = goal => {
  if (!goal) return null
  return {
    ...goal,
    targetAmount: Number(goal.targetAmount),
    currentAmount: Number(goal.currentAmount),
    deadline: dateOnly(goal.deadline)
  }
}

const normalizeInvestment = investment => {
  if (!investment) return null
  return {
    ...investment,
    amount: Number(investment.amount),
    date: dateOnly(investment.date),
    cdiPercent: investment.cdiPercent === null || investment.cdiPercent === undefined
      ? null
      : Number(investment.cdiPercent),
    quantity: investment.quantity === null || investment.quantity === undefined
      ? null
      : Number(investment.quantity),
    currentPrice: investment.currentPrice === null || investment.currentPrice === undefined
      ? null
      : Number(investment.currentPrice)
  }
}

const normalizeBill = bill => {
  if (!bill) return null
  const normalized = normalizeRecurringBill({
    ...bill,
    amount: Number(bill.amount),
    startDate: dateOnly(bill.startDate),
    endDate: bill.endDate ? dateOnly(bill.endDate) : null
  })
  return {
    ...normalized,
    startDate: dateOnly(normalized.startDate),
    endDate: normalized.endDate ? dateOnly(normalized.endDate) : null
  }
}

const transactionPayload = transaction => ({
  description: transaction.description,
  amount: Number(transaction.amount),
  type: transaction.type,
  date: dateOnly(transaction.date),
  categoryId: transaction.categoryId || null,
  notes: transaction.notes ?? null,
  recurringBillId: transaction.recurringBillId ?? null,
  recurringOccurrenceDate: transaction.recurringOccurrenceDate
    ? dateOnly(transaction.recurringOccurrenceDate)
    : null,
  investmentId: transaction.investmentId ?? null
})

const billPayload = bill => ({
  description: bill.description,
  amount: Number(bill.amount),
  amountMode: bill.amountMode === 'variable' ? 'variable' : 'fixed',
  categoryId: bill.categoryId || null,
  dueDay: Number(bill.dueDay),
  frequency: bill.frequency,
  startDate: dateOnly(bill.startDate),
  endDate: bill.endDate ? dateOnly(bill.endDate) : null,
  ...(bill.legacyStatusMigrated === true ? { legacyStatusMigrated: true } : {})
})

async function loadBillsWithTransactions(options = {}) {
  const [bills, transactions] = await Promise.all([
    apiClient.get('/recurring-bills', options),
    apiClient.get('/transactions', options)
  ])

  return {
    bills: asList(bills).map(normalizeBill),
    transactions: asList(transactions).map(normalizeTransaction)
  }
}

export const dataService = {
  health: () => apiClient.get('/health'),

  transactions: {
    getAll: async (options) =>
      asList(await apiClient.get('/transactions', options)).map(normalizeTransaction),
    getById: async (id, options) =>
      normalizeTransaction(await apiClient.get(`/transactions/${id}`, options)),
    getByMonthYear: async (monthYear, options) => {
      const transactions = await dataService.transactions.getAll(options)
      return transactions.filter(t => String(t.date || '').startsWith(monthYear))
    },
    getByType: async (type, options) => {
      const transactions = await dataService.transactions.getAll(options)
      return transactions.filter(t => t.type === type)
    },
    getByCategory: async (categoryId, options) => {
      const transactions = await dataService.transactions.getAll(options)
      return transactions.filter(t => t.categoryId === categoryId)
    },
    create: async transaction =>
      normalizeTransaction(
        await apiClient.post('/transactions', transactionPayload(transaction))
      ),
    update: async (id, updates) => {
      const current = await apiClient.get(`/transactions/${id}`)
      const merged = { ...current, ...updates }
      return normalizeTransaction(
        await apiClient.put(`/transactions/${id}`, transactionPayload(merged))
      )
    },
    delete: id => apiClient.delete(`/transactions/${id}`)
  },

  categories: {
    getAll: async (options) =>
      asList(await apiClient.get('/categories', options)).map(normalizeCategory),
    getById: async (id, options) =>
      normalizeCategory(await apiClient.get(`/categories/${id}`, options)),
    getByType: async (type, options) => {
      const categories = await dataService.categories.getAll(options)
      return categories.filter(c => c.type === type)
    },
    create: input =>
      apiClient.post('/categories', {
        name: input.name,
        type: input.type,
        icon: input.icon || 'CreditCard',
        color: input.color || null
      }),
    update: async (id, input) => {
      const current = await apiClient.get(`/categories/${id}`)
      return apiClient.put(`/categories/${id}`, {
        name: input.name ?? current.name,
        type: input.type ?? current.type,
        icon: input.icon ?? current.icon,
        color: input.color ?? current.color
      })
    },
    delete: id => apiClient.delete(`/categories/${id}`),
    getUsage: async (id, options) => {
      const [transactions, budgets, goals, recurringBills] = await Promise.all([
        dataService.transactions.getAll(options),
        dataService.budgets.getAll(options),
        dataService.goals.getAll(options),
        dataService.recurringBills.getAll(options)
      ])

      const count = list => list.filter(item => item.categoryId === id).length

      return {
        transactions: count(transactions),
        budgets: count(budgets),
        goals: count(goals),
        recurringBills: count(recurringBills)
      }
    },
    reassignAndDelete: (sourceId, targetId) =>
      apiClient.post(`/categories/${sourceId}/reassign`, {
        targetId: targetId || null
      })
  },

  budgets: {
    getAll: async (options) =>
      asList(await apiClient.get('/budgets', options)).map(normalizeBudget),
    getByMonthYear: async (monthYear, options) =>
      asList(await apiClient.get(`/budgets/month/${monthYear}`, options)).map(normalizeBudget),
    getById: async (id, options) =>
      normalizeBudget(await apiClient.get(`/budgets/${id}`, options)),
    create: budget =>
      apiClient.post('/budgets', {
        monthYear: budget.monthYear,
        categoryId: budget.categoryId || null,
        limit: Number(budget.limit)
      }),
    update: async (id, updates) => {
      const current = await apiClient.get(`/budgets/${id}`)
      const merged = { ...current, ...updates }
      return apiClient.put(`/budgets/${id}`, {
        monthYear: merged.monthYear,
        categoryId: merged.categoryId || null,
        limit: Number(merged.limit)
      })
    },
    delete: id => apiClient.delete(`/budgets/${id}`)
  },

  goals: {
    getAll: async (options) =>
      asList(await apiClient.get('/goals', options)).map(normalizeGoal),
    getById: async (id, options) =>
      normalizeGoal(await apiClient.get(`/goals/${id}`, options)),
    create: goal =>
      apiClient.post('/goals', {
        name: goal.name,
        targetAmount: Number(goal.targetAmount),
        currentAmount: Number(goal.currentAmount) || 0,
        deadline: dateOnly(goal.deadline),
        categoryId: goal.categoryId || null
      }),
    update: async (id, updates) => {
      const current = await apiClient.get(`/goals/${id}`)
      const merged = { ...current, ...updates }
      return apiClient.put(`/goals/${id}`, {
        name: merged.name,
        targetAmount: Number(merged.targetAmount),
        currentAmount: Number(merged.currentAmount) || 0,
        deadline: dateOnly(merged.deadline),
        categoryId: merged.categoryId || null
      })
    },
    delete: id => apiClient.delete(`/goals/${id}`)
  },

  investments: {
    getAll: async (options) =>
      asList(await apiClient.get('/investments', options)).map(normalizeInvestment),
    getById: async (id, options) =>
      normalizeInvestment(await apiClient.get(`/investments/${id}`, options)),
    create: investment =>
      apiClient.post('/investments', {
        name: investment.name,
        type: investment.type,
        institution: investment.institution || '',
        amount: Number(investment.amount),
        date: dateOnly(investment.date),
        notes: investment.notes || null,
        ticker: investment.ticker || null,
        cdiPercent: investment.cdiPercent === '' || investment.cdiPercent === null || investment.cdiPercent === undefined
          ? null
          : Number(investment.cdiPercent),
        quantity: investment.quantity === '' || investment.quantity === null || investment.quantity === undefined
          ? null
          : Number(investment.quantity),
        currentPrice: investment.currentPrice === '' || investment.currentPrice === null || investment.currentPrice === undefined
          ? null
          : Number(investment.currentPrice)
      }),
    update: (id, updates) =>
      apiClient.put(`/investments/${id}`, {
        ...updates,
        ...(updates.date ? { date: dateOnly(updates.date) } : {})
      }),
    delete: id => apiClient.delete(`/investments/${id}`)
  },

  recurringBills: {
    getAll: async (options) =>
      asList(await apiClient.get('/recurring-bills', options)).map(normalizeBill),
    getById: async (id, options) =>
      normalizeBill(await apiClient.get(`/recurring-bills/${id}`, options)),
    getUpcoming: async (days = 15, referenceDate = new Date(), options = {}) => {
      const { bills, transactions } = await loadBillsWithTransactions(options)
      return getUpcomingOccurrences(bills, transactions, days, referenceDate)
    },
    getOccurrences: async (billId, periodStart, periodEnd, options = {}) => {
      const [bill, transactions] = await Promise.all([
        dataService.recurringBills.getById(billId, options),
        dataService.transactions.getAll(options)
      ])
      return getBillOccurrences(bill, transactions, periodStart, periodEnd)
    },
    getNextOccurrence: async (billId, referenceDate = new Date(), options = {}) => {
      const [bill, transactions] = await Promise.all([
        dataService.recurringBills.getById(billId, options),
        dataService.transactions.getAll(options)
      ])
      return getNextOccurrenceForBill(bill, transactions, referenceDate)
    },
    // Helpers puros mantidos para telas que já têm os dados carregados.
    addPeriod: (date, frequency, preferredDay) =>
      addRecurringPeriod(date, frequency, preferredDay),
    generateOccurrences: (bill, startDate, endDate, periodStart, periodEnd, transactions = []) =>
      generateOccurrences(bill, startDate, endDate, periodStart, periodEnd, transactions),
    create: async bill =>
      normalizeBill(await apiClient.post('/recurring-bills', billPayload(bill))),
    update: async (id, updates) => {
      const current = await apiClient.get(`/recurring-bills/${id}`)
      const merged = { ...current, ...updates }
      return normalizeBill(
        await apiClient.put(`/recurring-bills/${id}`, billPayload(merged))
      )
    },
    delete: id => apiClient.delete(`/recurring-bills/${id}`),
    setOccurrenceAmount: (billId, occurrenceDate, amount) =>
      apiClient.put(
        `/recurring-bills/${billId}/occurrences/${toDateOnlyString(occurrenceDate)}/amount`,
        { amount: Number(amount) }
      ),
    toggleOccurrencePaid: (billId, occurrenceDate, paid) => {
      const date = toDateOnlyString(occurrenceDate)
      return paid
        ? apiClient.patch(`/recurring-bills/${billId}/occurrences/${date}/payment`)
        : apiClient.delete(`/recurring-bills/${billId}/occurrences/${date}/payment`)
    }
  },

  calculations
}

export default dataService
