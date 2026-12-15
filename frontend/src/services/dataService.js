const STORAGE_KEYS = {
  transactions: 'monevo_transactions',
  budgets: 'monevo_budgets',
  goals: 'monevo_goals',
  investments: 'monevo_investments',
  categories: 'monevo_categories',
  recurringBills: 'monevo_recurring_bills'
}

function getFromStorage(key, defaultValue = []) {
  try {
    const data = localStorage.getItem(key)
    return data ? JSON.parse(data) : defaultValue
  } catch {
    return defaultValue
  }
}

function saveToStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data))
}

function generateId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

const defaultCategories = [
  { id: 'cat-1', name: 'Salário', type: 'income', color: '#3fb950', icon: '💰' },
  { id: 'cat-2', name: 'Freelance', type: 'income', color: '#3fb950', icon: '💻' },
  { id: 'cat-3', name: 'Investimentos', type: 'income', color: '#3fb950', icon: '📈' },
  { id: 'cat-4', name: 'Outras receitas', type: 'income', color: '#3fb950', icon: '💵' },
  { id: 'cat-5', name: 'Moradia', type: 'expense', color: '#f85149', icon: '🏠' },
  { id: 'cat-6', name: 'Alimentação', type: 'expense', color: '#f85149', icon: '🍔' },
  { id: 'cat-7', name: 'Transporte', type: 'expense', color: '#f85149', icon: '🚌' },
  { id: 'cat-8', name: 'Saúde', type: 'expense', color: '#f85149', icon: '🏥' },
  { id: 'cat-9', name: 'Educação', type: 'expense', color: '#f85149', icon: '📚' },
  { id: 'cat-10', name: 'Lazer', type: 'expense', color: '#f85149', icon: '🎮' },
  { id: 'cat-11', name: 'Compras', type: 'expense', color: '#f85149', icon: '🛍️' },
  { id: 'cat-12', name: 'Outras despesas', type: 'expense', color: '#f85149', icon: '💸' },
  { id: 'cat-13', name: 'Renda Fixa', type: 'investment', color: '#1F6FEB', icon: '🏛️' },
  { id: 'cat-14', name: 'Renda Variável', type: 'investment', color: '#1F6FEB', icon: '📊' },
  { id: 'cat-15', name: 'Fundos', type: 'investment', color: '#1F6FEB', icon: '📦' },
  { id: 'cat-16', name: 'Cripto', type: 'investment', color: '#1F6FEB', icon: '₿' },
  { id: 'cat-17', name: 'Outros investimentos', type: 'investment', color: '#1F6FEB', icon: '💎' }
]

const defaultTransactions = [
  { id: '1', description: 'Salário', amount: 3000, type: 'income', categoryId: 'cat-1', date: '2026-11-05', notes: '' },
  { id: '2', description: 'Freelance', amount: 500, type: 'income', categoryId: 'cat-2', date: '2026-11-10', notes: '' },
  { id: '3', description: 'Aluguel', amount: 1200, type: 'expense', categoryId: 'cat-5', date: '2026-11-10', notes: '' },
  { id: '4', description: 'Internet', amount: 100, type: 'expense', categoryId: 'cat-7', date: '2026-11-12', notes: '' },
  { id: '5', description: 'Tesouro Direto', amount: 500, type: 'investment', categoryId: 'cat-13', date: '2026-11-20', notes: '' }
]

const defaultBudgets = [
  { id: 'budget-1', monthYear: '2026-11', categoryId: 'cat-5', limit: 1500 },
  { id: 'budget-2', monthYear: '2026-11', categoryId: 'cat-6', limit: 800 },
  { id: 'budget-3', monthYear: '2026-11', categoryId: 'cat-7', limit: 400 }
]

const defaultGoals = [
  { id: 'goal-1', name: 'Reserva de emergência', targetAmount: 10000, currentAmount: 3500, deadline: '2027-06-30', categoryId: 'cat-13' },
  { id: 'goal-2', name: 'Viagem de férias', targetAmount: 5000, currentAmount: 1200, deadline: '2027-01-15', categoryId: 'cat-9' }
]

const defaultInvestments = [
  { id: 'inv-1', name: 'Tesouro Selic 2029', type: 'Renda Fixa', amount: 5000, institution: 'Tesouro Direto', date: '2026-01-15', notes: 'Título público atrelado à Selic' },
  { id: 'inv-2', name: 'Fundo Imobiliário XPLG11', type: 'Fundos', amount: 3000, institution: 'XP Investimentos', date: '2026-03-10', notes: 'FII de logística' }
]

const defaultRecurringBills = [
  { id: 'bill-1', description: 'Aluguel', amount: 1200, categoryId: 'cat-5', dueDay: 10, startDate: '2026-11-10', endDate: null, frequency: 'monthly', status: 'paid' },
  { id: 'bill-2', description: 'Internet', amount: 100, categoryId: 'cat-7', dueDay: 20, startDate: '2026-11-20', endDate: null, frequency: 'monthly', status: 'pending' },
  { id: 'bill-3', description: 'Netflix', amount: 39.90, categoryId: 'cat-10', dueDay: 25, startDate: '2026-11-25', endDate: null, frequency: 'monthly', status: 'pending' },
  { id: 'bill-4', description: 'Energia elétrica', amount: 180, categoryId: 'cat-5', dueDay: 28, startDate: '2026-11-28', endDate: null, frequency: 'monthly', status: 'pending' }
]

function initializeStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.categories)) {
    saveToStorage(STORAGE_KEYS.categories, defaultCategories)
  }
  if (!localStorage.getItem(STORAGE_KEYS.transactions)) {
    saveToStorage(STORAGE_KEYS.transactions, defaultTransactions)
  }
  if (!localStorage.getItem(STORAGE_KEYS.budgets)) {
    saveToStorage(STORAGE_KEYS.budgets, defaultBudgets)
  }
  if (!localStorage.getItem(STORAGE_KEYS.goals)) {
    saveToStorage(STORAGE_KEYS.goals, defaultGoals)
  }
  if (!localStorage.getItem(STORAGE_KEYS.investments)) {
    saveToStorage(STORAGE_KEYS.investments, defaultInvestments)
  }
  if (!localStorage.getItem(STORAGE_KEYS.recurringBills)) {
    saveToStorage(STORAGE_KEYS.recurringBills, defaultRecurringBills)
  }
}

const RECURRING_FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'yearly']
const DAYS_BY_FREQUENCY = { weekly: 7, biweekly: 14 }
const MONTHS_BY_FREQUENCY = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 }
const ONE_DAY_MS = 24 * 60 * 60 * 1000

function pad2(value) {
  return String(value).padStart(2, '0')
}

function parseDateOnly(value) {
  if (!value) return null

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return new Date(value.getFullYear(), value.getMonth(), value.getDate())
  }

  if (typeof value !== 'string') return null

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const date = new Date(year, month, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}

function toDateOnlyString(value) {
  const date = value instanceof Date ? value : parseDateOnly(value)
  if (!date || Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

function dateWithClampedDay(year, month, day) {
  const numericDay = Number.isFinite(Number(day)) ? Number(day) : 1
  const safeDay = Math.min(Math.max(numericDay, 1), daysInMonth(year, month))
  return new Date(year, month, safeDay)
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

function normalizeFrequency(frequency) {
  return RECURRING_FREQUENCIES.includes(frequency) ? frequency : 'monthly'
}

function addRecurringPeriod(date, frequency, preferredDay) {
  const base = parseDateOnly(date) || new Date()
  const normalizedFrequency = normalizeFrequency(frequency)

  if (DAYS_BY_FREQUENCY[normalizedFrequency]) {
    return addDays(base, DAYS_BY_FREQUENCY[normalizedFrequency])
  }

  const monthStep = MONTHS_BY_FREQUENCY[normalizedFrequency] || 1
  const targetMonth = new Date(base.getFullYear(), base.getMonth() + monthStep, 1)
  return dateWithClampedDay(
    targetMonth.getFullYear(),
    targetMonth.getMonth(),
    preferredDay || base.getDate()
  )
}

/**
 * Normalizes legacy and current recurring-bill records.
 * It fills missing dates from dueDay/dueDate, migrates the old bill-level
 * paid flag into paidOccurrences and guarantees a valid frequency.
 */
function normalizeRecurringBill(bill) {
  const today = new Date()
  const frequency = normalizeFrequency(bill.frequency)
  const rawDueDay = Number(bill.dueDay)
  const hasValidDueDay = Number.isInteger(rawDueDay) && rawDueDay >= 1 && rawDueDay <= 31

  let startDate = parseDateOnly(bill.startDate) || parseDateOnly(bill.dueDate)
  const fallbackDay = hasValidDueDay ? rawDueDay : today.getDate()

  if (!startDate) {
    startDate = dateWithClampedDay(today.getFullYear(), today.getMonth(), fallbackDay)
  }

  const dueDay = hasValidDueDay ? rawDueDay : startDate.getDate()
  const endDate = parseDateOnly(bill.endDate)
  const paidOccurrences = Array.isArray(bill.paidOccurrences)
    ? [...new Set(bill.paidOccurrences.map(item => toDateOnlyString(item)).filter(Boolean))]
    : []

  let legacyStatusMigrated = bill.legacyStatusMigrated === true
  if (!legacyStatusMigrated) {
    if (bill.status === 'paid' && paidOccurrences.length === 0) {
      const currentOccurrence = dateWithClampedDay(today.getFullYear(), today.getMonth(), dueDay)
      const paidDate = currentOccurrence < startDate ? startDate : currentOccurrence
      const paidDateString = toDateOnlyString(paidDate)
      if (paidDateString && (!endDate || paidDate <= endDate)) {
        paidOccurrences.push(paidDateString)
      }
    }
    legacyStatusMigrated = true
  }

  return {
    ...bill,
    frequency,
    dueDay,
    startDate: toDateOnlyString(startDate),
    endDate: endDate ? toDateOnlyString(endDate) : null,
    paidOccurrences,
    legacyStatusMigrated
  }
}

function generateBillOccurrences(bill, periodStart, periodEnd) {
  const normalizedBill = normalizeRecurringBill(bill)
  const startDate = parseDateOnly(normalizedBill.startDate)
  const endDate = parseDateOnly(normalizedBill.endDate)
  const from = parseDateOnly(periodStart)
  const to = parseDateOnly(periodEnd)

  if (!startDate || !from || !to || to < from) return []
  if (to < startDate) return []
  if (endDate && endDate < from) return []

  const { frequency, dueDay } = normalizedBill
  const occurrences = []
  const seenDates = new Set()
  let currentDate

  if (DAYS_BY_FREQUENCY[frequency]) {
    const step = DAYS_BY_FREQUENCY[frequency]
    currentDate = startDate

    // Jump directly to the requested window instead of walking years of history.
    if (currentDate < from) {
      const diffDays = Math.floor((from.getTime() - currentDate.getTime()) / ONE_DAY_MS)
      const steps = Math.floor(diffDays / step)
      currentDate = addDays(currentDate, Math.max(steps, 0) * step)
      while (currentDate < from) currentDate = addDays(currentDate, step)
    }
  } else {
    currentDate = dateWithClampedDay(startDate.getFullYear(), startDate.getMonth(), dueDay)
    if (currentDate < startDate) {
      currentDate = addRecurringPeriod(currentDate, frequency, dueDay)
    }

    let jumpGuard = 0
    while (currentDate < from && jumpGuard < 600) {
      currentDate = addRecurringPeriod(currentDate, frequency, dueDay)
      jumpGuard++
    }
  }

  let guard = 0
  while (currentDate <= to && (!endDate || currentDate <= endDate) && guard < 600) {
    const dateString = toDateOnlyString(currentDate)
    if (dateString && currentDate >= from && !seenDates.has(dateString)) {
      seenDates.add(dateString)
      occurrences.push({
        id: `${normalizedBill.id}-${dateString}`,
        billId: normalizedBill.id,
        description: normalizedBill.description,
        amount: normalizedBill.amount,
        categoryId: normalizedBill.categoryId,
        dueDate: dateString,
        frequency,
        status: normalizedBill.paidOccurrences.includes(dateString) ? 'paid' : 'pending',
        isOccurrence: true
      })
    }

    currentDate = addRecurringPeriod(currentDate, frequency, dueDay)
    guard++
  }

  return occurrences
}

function migrateRecurringBills() {
  const storedBills = getFromStorage(STORAGE_KEYS.recurringBills)
  if (!Array.isArray(storedBills) || storedBills.length === 0) return

  let changed = false
  const migratedBills = storedBills.map((bill) => {
    const normalizedBill = normalizeRecurringBill(bill)
    if (JSON.stringify(normalizedBill) !== JSON.stringify(bill)) changed = true
    return normalizedBill
  })

  if (changed) saveToStorage(STORAGE_KEYS.recurringBills, migratedBills)
}

initializeStorage()
migrateRecurringBills()

export const dataService = {
  transactions: {
    getAll: () => getFromStorage(STORAGE_KEYS.transactions),
    getById: (id) => getFromStorage(STORAGE_KEYS.transactions).find(t => t.id === id),
    getByMonthYear: (monthYear) => getFromStorage(STORAGE_KEYS.transactions).filter(t => t.date.startsWith(monthYear)),
    getByType: (type) => getFromStorage(STORAGE_KEYS.transactions).filter(t => t.type === type),
    getByCategory: (categoryId) => getFromStorage(STORAGE_KEYS.transactions).filter(t => t.categoryId === categoryId),
    create: (transaction) => {
      const transactions = getFromStorage(STORAGE_KEYS.transactions)
      const newTransaction = { ...transaction, id: generateId() }
      saveToStorage(STORAGE_KEYS.transactions, [...transactions, newTransaction])
      return newTransaction
    },
    update: (id, updates) => {
      const transactions = getFromStorage(STORAGE_KEYS.transactions)
      const index = transactions.findIndex(t => t.id === id)
      if (index !== -1) {
        transactions[index] = { ...transactions[index], ...updates }
        saveToStorage(STORAGE_KEYS.transactions, transactions)
        return transactions[index]
      }
      return null
    },
    delete: (id) => {
      const transactions = getFromStorage(STORAGE_KEYS.transactions).filter(t => t.id !== id)
      saveToStorage(STORAGE_KEYS.transactions, transactions)
      return true
    }
  },

  categories: {
    getAll: () => getFromStorage(STORAGE_KEYS.categories),
    getById: (id) => getFromStorage(STORAGE_KEYS.categories).find(c => c.id === id),
    getByType: (type) => getFromStorage(STORAGE_KEYS.categories).filter(c => c.type === type),
    create: (category) => {
      const categories = getFromStorage(STORAGE_KEYS.categories)
      const newCategory = { ...category, id: generateId() }
      saveToStorage(STORAGE_KEYS.categories, [...categories, newCategory])
      return newCategory
    },
    update: (id, updates) => {
      const categories = getFromStorage(STORAGE_KEYS.categories)
      const index = categories.findIndex(c => c.id === id)
      if (index !== -1) {
        categories[index] = { ...categories[index], ...updates }
        saveToStorage(STORAGE_KEYS.categories, categories)
        return categories[index]
      }
      return null
    },
    delete: (id) => {
      const categories = getFromStorage(STORAGE_KEYS.categories).filter(c => c.id !== id)
      saveToStorage(STORAGE_KEYS.categories, categories)
      return true
    }
  },

  budgets: {
    getAll: () => getFromStorage(STORAGE_KEYS.budgets),
    getByMonthYear: (monthYear) => getFromStorage(STORAGE_KEYS.budgets).filter(b => b.monthYear === monthYear),
    getById: (id) => getFromStorage(STORAGE_KEYS.budgets).find(b => b.id === id),
    create: (budget) => {
      const budgets = getFromStorage(STORAGE_KEYS.budgets)
      const newBudget = { ...budget, id: generateId() }
      saveToStorage(STORAGE_KEYS.budgets, [...budgets, newBudget])
      return newBudget
    },
    update: (id, updates) => {
      const budgets = getFromStorage(STORAGE_KEYS.budgets)
      const index = budgets.findIndex(b => b.id === id)
      if (index !== -1) {
        budgets[index] = { ...budgets[index], ...updates }
        saveToStorage(STORAGE_KEYS.budgets, budgets)
        return budgets[index]
      }
      return null
    },
    delete: (id) => {
      const budgets = getFromStorage(STORAGE_KEYS.budgets).filter(b => b.id !== id)
      saveToStorage(STORAGE_KEYS.budgets, budgets)
      return true
    }
  },

  goals: {
    getAll: () => getFromStorage(STORAGE_KEYS.goals),
    getById: (id) => getFromStorage(STORAGE_KEYS.goals).find(g => g.id === id),
    create: (goal) => {
      const goals = getFromStorage(STORAGE_KEYS.goals)
      const newGoal = { ...goal, id: generateId() }
      saveToStorage(STORAGE_KEYS.goals, [...goals, newGoal])
      return newGoal
    },
    update: (id, updates) => {
      const goals = getFromStorage(STORAGE_KEYS.goals)
      const index = goals.findIndex(g => g.id === id)
      if (index !== -1) {
        goals[index] = { ...goals[index], ...updates }
        saveToStorage(STORAGE_KEYS.goals, goals)
        return goals[index]
      }
      return null
    },
    delete: (id) => {
      const goals = getFromStorage(STORAGE_KEYS.goals).filter(g => g.id !== id)
      saveToStorage(STORAGE_KEYS.goals, goals)
      return true
    }
  },

  investments: {
    getAll: () => getFromStorage(STORAGE_KEYS.investments),
    getById: (id) => getFromStorage(STORAGE_KEYS.investments).find(i => i.id === id),
    create: (investment) => {
      const investments = getFromStorage(STORAGE_KEYS.investments)
      const newInvestment = { ...investment, id: generateId() }
      saveToStorage(STORAGE_KEYS.investments, [...investments, newInvestment])
      return newInvestment
    },
    update: (id, updates) => {
      const investments = getFromStorage(STORAGE_KEYS.investments)
      const index = investments.findIndex(i => i.id === id)
      if (index !== -1) {
        investments[index] = { ...investments[index], ...updates }
        saveToStorage(STORAGE_KEYS.investments, investments)
        return investments[index]
      }
      return null
    },
    delete: (id) => {
      const investments = getFromStorage(STORAGE_KEYS.investments).filter(i => i.id !== id)
      saveToStorage(STORAGE_KEYS.investments, investments)
      return true
    }
  },

  recurringBills: {
    getAll: () => getFromStorage(STORAGE_KEYS.recurringBills).map(normalizeRecurringBill),
    getById: (id) => {
      const bill = getFromStorage(STORAGE_KEYS.recurringBills).find(item => item.id === id)
      return bill ? normalizeRecurringBill(bill) : null
    },
    getUpcoming: (days = 15, referenceDate = new Date()) => {
      const from = parseDateOnly(referenceDate) || parseDateOnly(new Date())
      const numericDays = Number(days)
      const to = addDays(from, Number.isFinite(numericDays) ? Math.max(numericDays, 0) : 0)
      const occurrences = []

      getFromStorage(STORAGE_KEYS.recurringBills).forEach((bill) => {
        occurrences.push(...generateBillOccurrences(bill, from, to))
      })

      const uniqueOccurrences = new Map(occurrences.map(item => [item.id, item]))
      return [...uniqueOccurrences.values()].sort(
        (a, b) => new Date(`${a.dueDate}T00:00:00`) - new Date(`${b.dueDate}T00:00:00`)
      )
    },

    getOccurrences: (billId, periodStart, periodEnd) => {
      const bill = getFromStorage(STORAGE_KEYS.recurringBills).find(item => item.id === billId)
      if (!bill) return []
      return generateBillOccurrences(bill, periodStart, periodEnd)
    },

    getNextOccurrence: (billId, referenceDate = new Date()) => {
      const bill = getFromStorage(STORAGE_KEYS.recurringBills).find(item => item.id === billId)
      if (!bill) return null

      const from = parseDateOnly(referenceDate) || parseDateOnly(new Date())
      const occurrences = generateBillOccurrences(bill, from, addDays(from, 400))
      return occurrences[0] || null
    },

    // Keep the helper public so screens can preview dates without duplicating rules.
    addPeriod: (date, frequency, preferredDay) => addRecurringPeriod(date, frequency, preferredDay),

    // Compatibility wrapper around the shared occurrence generator.
    generateOccurrences: (bill, startDate, endDate, periodStart, periodEnd) => {
      const mergedBill = {
        ...bill,
        startDate: toDateOnlyString(startDate) || bill.startDate,
        endDate: endDate === undefined ? bill.endDate : toDateOnlyString(endDate)
      }
      const from = periodStart || mergedBill.startDate || new Date()
      const to = periodEnd || endDate || addRecurringPeriod(from, mergedBill.frequency)
      return generateBillOccurrences(mergedBill, from, to)
    },
    create: (bill) => {
      const bills = getFromStorage(STORAGE_KEYS.recurringBills)
      const newBill = normalizeRecurringBill({
        ...bill,
        id: generateId(),
        paidOccurrences: Array.isArray(bill.paidOccurrences) ? bill.paidOccurrences : []
      })
      saveToStorage(STORAGE_KEYS.recurringBills, [...bills, newBill])
      return newBill
    },
    update: (id, updates) => {
      const bills = getFromStorage(STORAGE_KEYS.recurringBills)
      const index = bills.findIndex(b => b.id === id)
      if (index !== -1) {
        const updatedBill = normalizeRecurringBill({ ...bills[index], ...updates })
        bills[index] = updatedBill
        saveToStorage(STORAGE_KEYS.recurringBills, bills)
        return updatedBill
      }
      return null
    },
    delete: (id) => {
      const storedBills = getFromStorage(STORAGE_KEYS.recurringBills)
      const bills = storedBills.filter(b => b.id !== id)
      if (bills.length === storedBills.length) return false
      saveToStorage(STORAGE_KEYS.recurringBills, bills)
      return true
    },
    // Toggle paid status for a specific occurrence. The date is the stable key,
    // so repeated calls cannot create duplicate paid markers.
    toggleOccurrencePaid: (billId, occurrenceDate, paid) => {
      const bills = getFromStorage(STORAGE_KEYS.recurringBills)
      const index = bills.findIndex(b => b.id === billId)
      if (index === -1) return null

      const bill = normalizeRecurringBill(bills[index])
      const dateString = toDateOnlyString(occurrenceDate)
      if (!dateString) return bill

      const paidOccurrences = new Set(bill.paidOccurrences)
      if (paid) {
        paidOccurrences.add(dateString)
      } else {
        paidOccurrences.delete(dateString)
      }

      const updatedBill = {
        ...bill,
        paidOccurrences: [...paidOccurrences].sort()
      }

      bills[index] = updatedBill
      saveToStorage(STORAGE_KEYS.recurringBills, bills)
      return updatedBill
    }
  },

  calculations: {
    getTotalByType: (transactions, type) => {
      return transactions
        .filter(t => t.type === type)
        .reduce((sum, t) => sum + t.amount, 0)
    },
    getBalance: (transactions) => {
      const income = dataService.calculations.getTotalByType(transactions, 'income')
      const expense = dataService.calculations.getTotalByType(transactions, 'expense')
      return income - expense
    },
    getExpensesByCategory: (transactions, categories) => {
      const expenses = transactions.filter(t => t.type === 'expense')
      const categoryMap = new Map(categories.map(c => [c.id, { ...c, total: 0 }]))

      expenses.forEach(t => {
        if (categoryMap.has(t.categoryId)) {
          categoryMap.get(t.categoryId).total += t.amount
        }
      })

      return Array.from(categoryMap.values())
        .filter(c => c.total > 0)
        .sort((a, b) => b.total - a.total)
    },
    getBudgetProgress: (budgets, transactions, categories = []) => {
      const categoryMap = new Map(categories.map(category => [category.id, category]))

      return budgets.map(budget => {
        const categoryTransactions = transactions.filter(t =>
          t.type === 'expense' && t.categoryId === budget.categoryId
        )
        const spent = categoryTransactions.reduce((sum, t) => sum + t.amount, 0)
        const percentage = budget.limit > 0 ? (spent / budget.limit) * 100 : 0
        return {
          ...budget,
          categoryName: categoryMap.get(budget.categoryId)?.name || 'Categoria desconhecida',
          spent,
          remaining: budget.limit - spent,
          percentage: Math.round(percentage),
          status: percentage >= 100 ? 'danger' : percentage >= 80 ? 'warning' : 'normal'
        }
      })
    },
    getGoalProgress: (goals) => {
      return goals.map(goal => ({
        ...goal,
        percentage: goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0,
        isCompleted: goal.currentAmount >= goal.targetAmount
      }))
    },
    getTotalInvestments: (investments) => {
      return investments.reduce((sum, inv) => sum + inv.amount, 0)
    }
  }
}