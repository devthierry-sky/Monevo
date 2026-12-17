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

const CATEGORY_TYPES = ['income', 'expense', 'investment']
const CATEGORY_TYPE_COLORS = { income: '#3fb950', expense: '#f85149', investment: '#1f6feb' }
const normalizeCategoryName = value => String(value ?? '').trim().replace(/\s+/g, ' ')
const categoryNameKey = value => normalizeCategoryName(value).toLocaleLowerCase('pt-BR')
class CategoryError extends Error {
  constructor(field, message) { super(message); this.name = 'CategoryError'; this.field = field }
}

function getCategoryUsage(categoryId) {
  const countByCategory = key => getFromStorage(key).filter(item => item.categoryId === categoryId).length

  return {
    transactions: countByCategory(STORAGE_KEYS.transactions),
    budgets: countByCategory(STORAGE_KEYS.budgets),
    goals: countByCategory(STORAGE_KEYS.goals),
    recurringBills: countByCategory(STORAGE_KEYS.recurringBills)
  }
}

function hasCategoryUsage(usage) {
  return Object.values(usage).some(count => count > 0)
}

function validateCategoryInput(input, currentId = null) {
  const name = normalizeCategoryName(input?.name)
  if (!name) throw new CategoryError('name', 'Informe o nome da categoria')

  const type = input?.type
  if (!CATEGORY_TYPES.includes(type)) throw new CategoryError('type', 'Selecione o tipo')

  const duplicate = getFromStorage(STORAGE_KEYS.categories).some(category =>
    category.id !== currentId &&
    category.type === type &&
    categoryNameKey(category.name) === categoryNameKey(name)
  )
  if (duplicate) throw new CategoryError('name', 'Já existe uma categoria com este nome neste tipo')

  return {
    name,
    type,
    icon: input?.icon || 'CreditCard',
    color: CATEGORY_TYPE_COLORS[type]
  }
}

function reassignCategoryRecords(key, sourceId, targetId) {
  let count = 0
  const items = getFromStorage(key).map(item => {
    if (item.categoryId !== sourceId) return item
    count++
    return { ...item, categoryId: targetId }
  })

  if (count > 0) saveToStorage(key, items)
  return count
}

function detachCategoryRecords(key, sourceId) {
  let count = 0
  const items = getFromStorage(key).map(item => {
    if (item.categoryId !== sourceId) return item
    count++
    return { ...item, categoryId: null }
  })
  if (count > 0) saveToStorage(key, items)
  return count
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
 * paid flag into paidOccurrences, guarantees a valid frequency and
 * sanitizes per-occurrence amounts for fixed/variable bills.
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

  // Contas antigas sem o campo são tratadas como valor fixo.
  const amountMode = bill.amountMode === 'variable' ? 'variable' : 'fixed'
  const occurrenceAmounts = {}
  if (bill.occurrenceAmounts && typeof bill.occurrenceAmounts === 'object' && !Array.isArray(bill.occurrenceAmounts)) {
    for (const [key, value] of Object.entries(bill.occurrenceAmounts)) {
      const dateString = toDateOnlyString(key)
      const amount = Number(value)
      if (dateString && Number.isFinite(amount) && amount > 0) {
        occurrenceAmounts[dateString] = amount
      }
    }
  }

  return {
    ...bill,
    frequency,
    dueDay,
    startDate: toDateOnlyString(startDate),
    endDate: endDate ? toDateOnlyString(endDate) : null,
    paidOccurrences,
    legacyStatusMigrated,
    amountMode,
    occurrenceAmounts
  }
}

class RecurringBillError extends Error {
  constructor(field, message) { super(message); this.name = 'RecurringBillError'; this.field = field }
}

/**
 * Returns the amount that applies to one occurrence: the per-occurrence
 * override, the bill's default amount, or the linked expense when it is paid.
 */
function getOccurrenceAmount(bill, dateString, linkedTransactions) {
  if (bill.paidOccurrences.includes(dateString)) {
    const linked = linkedTransactions.find(
      t => t.recurringBillId === bill.id && t.recurringOccurrenceDate === dateString
    )
    if (linked) return linked.amount
  }
  return bill.occurrenceAmounts[dateString] ?? bill.amount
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
  const linkedTransactions = getFromStorage(STORAGE_KEYS.transactions)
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
        amount: getOccurrenceAmount(normalizedBill, dateString, linkedTransactions),
        amountMode: normalizedBill.amountMode,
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
      const transactions = getFromStorage(STORAGE_KEYS.transactions)
      const transaction = transactions.find(t => t.id === id)
      if (!transaction) return false

      saveToStorage(
        STORAGE_KEYS.transactions,
        transactions.filter(t => t.id !== id)
      )

      if (transaction.recurringBillId && transaction.recurringOccurrenceDate) {
        const bills = getFromStorage(STORAGE_KEYS.recurringBills)
        const index = bills.findIndex(b => b.id === transaction.recurringBillId)
        if (index !== -1) {
          const bill = normalizeRecurringBill(bills[index])
          const occurrenceDate = toDateOnlyString(transaction.recurringOccurrenceDate)
          if (occurrenceDate && bill.paidOccurrences.includes(occurrenceDate)) {
            bills[index] = {
              ...bill,
              paidOccurrences: bill.paidOccurrences.filter(date => date !== occurrenceDate)
            }
            saveToStorage(STORAGE_KEYS.recurringBills, bills)
          }
        }
      }

      return true
    }
  },

  categories: {
    getAll: () => getFromStorage(STORAGE_KEYS.categories),
    getById: (id) => getFromStorage(STORAGE_KEYS.categories).find(c => c.id === id),
    getByType: (type) => getFromStorage(STORAGE_KEYS.categories).filter(c => c.type === type),
    create: (input) => {
      const validated = validateCategoryInput(input)
      const categories = getFromStorage(STORAGE_KEYS.categories)
      const newCategory = { ...validated, id: generateId() }
      saveToStorage(STORAGE_KEYS.categories, [...categories, newCategory])
      return newCategory
    },
    update: (id, input) => {
      const categories = getFromStorage(STORAGE_KEYS.categories)
      const index = categories.findIndex(c => c.id === id)
      if (index === -1) return null

      const existing = categories[index]
      const validated = validateCategoryInput(input, id)

      if (validated.type !== existing.type && hasCategoryUsage(getCategoryUsage(id))) {
        throw new CategoryError('type', 'O tipo não pode ser alterado porque esta categoria possui vínculos.')
      }

      const updatedCategory = { ...existing, ...validated, id: existing.id }
      categories[index] = updatedCategory
      saveToStorage(STORAGE_KEYS.categories, categories)
      return updatedCategory
    },
    delete: (id) => {
      const categories = getFromStorage(STORAGE_KEYS.categories)
      if (!categories.some(c => c.id === id)) return false
      detachCategoryRecords(STORAGE_KEYS.transactions, id)
      detachCategoryRecords(STORAGE_KEYS.budgets, id)
      detachCategoryRecords(STORAGE_KEYS.goals, id)
      detachCategoryRecords(STORAGE_KEYS.recurringBills, id)
      saveToStorage(STORAGE_KEYS.categories, categories.filter(c => c.id !== id))
      return true
    },
    getUsage: (id) => getCategoryUsage(id),
    reassignAndDelete: (sourceId, targetId) => {
      const categories = getFromStorage(STORAGE_KEYS.categories)
      const category = categories.find(c => c.id === sourceId)
      const target = categories.find(c => c.id === targetId)

      if (!category) throw new CategoryError('target', 'Categoria de origem não encontrada')
      if (!target) throw new CategoryError('target', 'Categoria de destino não encontrada')
      if (sourceId === targetId) throw new CategoryError('target', 'Selecione uma categoria de destino diferente')
      if (category.type !== target.type) {
        throw new CategoryError('target', 'A categoria de destino deve ser do mesmo tipo')
      }

      const transactions = reassignCategoryRecords(STORAGE_KEYS.transactions, sourceId, targetId)
      const goals = reassignCategoryRecords(STORAGE_KEYS.goals, sourceId, targetId)
      const recurringBills = reassignCategoryRecords(STORAGE_KEYS.recurringBills, sourceId, targetId)

      const storedBudgets = getFromStorage(STORAGE_KEYS.budgets)
      const budgets = storedBudgets.filter(budget => budget.categoryId !== sourceId)
      let budgetsCount = 0
      let mergedBudgets = 0

      storedBudgets
        .filter(budget => budget.categoryId === sourceId)
        .forEach(budget => {
          budgetsCount++
          const targetBudget = budgets.find(item =>
            item.categoryId === targetId && item.monthYear === budget.monthYear
          )

          if (targetBudget) {
            targetBudget.limit = (Number(targetBudget.limit) || 0) + (Number(budget.limit) || 0)
            mergedBudgets++
          } else {
            budgets.push({ ...budget, categoryId: targetId })
          }
        })

      saveToStorage(STORAGE_KEYS.budgets, budgets)
      saveToStorage(STORAGE_KEYS.categories, categories.filter(c => c.id !== sourceId))

      return {
        category,
        target,
        transactions,
        budgets: budgetsCount,
        goals,
        recurringBills,
        mergedBudgets
      }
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
        const previousBill = normalizeRecurringBill(bills[index])
        let updatedBill = normalizeRecurringBill({ ...bills[index], ...updates })

        // Ao voltar para valor fixo, overrides de ocorrências não pagas deixam de fazer sentido;
        // os pagos permanecem para preservar o histórico.
        if (previousBill.amountMode === 'variable' && updatedBill.amountMode === 'fixed') {
          const paidDates = new Set(updatedBill.paidOccurrences)
          updatedBill = {
            ...updatedBill,
            occurrenceAmounts: Object.fromEntries(
              Object.entries(updatedBill.occurrenceAmounts).filter(([date]) => paidDates.has(date))
            )
          }
        }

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
    // Edits the amount of a single occurrence of a variable bill. When the
    // occurrence is already paid, the linked expense is updated in place.
    setOccurrenceAmount: (billId, occurrenceDate, amount) => {
      const bills = getFromStorage(STORAGE_KEYS.recurringBills)
      const index = bills.findIndex(b => b.id === billId)
      if (index === -1) return null

      const bill = normalizeRecurringBill(bills[index])
      if (bill.amountMode !== 'variable') {
        throw new RecurringBillError('amountMode', 'Esta conta usa valor fixo; ative o valor variável para editar ocorrências.')
      }

      const dateString = toDateOnlyString(occurrenceDate)
      const numericAmount = Number(amount)
      if (!dateString || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        throw new RecurringBillError('amount', 'Informe uma data e um valor válidos para a ocorrência.')
      }

      const roundedAmount = Math.round(numericAmount * 100) / 100
      const updatedBill = {
        ...bill,
        occurrenceAmounts: { ...bill.occurrenceAmounts, [dateString]: roundedAmount }
      }
      bills[index] = updatedBill
      saveToStorage(STORAGE_KEYS.recurringBills, bills)

      let transaction = null
      let transactionUpdated = false
      if (bill.paidOccurrences.includes(dateString)) {
        const transactions = getFromStorage(STORAGE_KEYS.transactions)
        const transactionIndex = transactions.findIndex(
          t => t.recurringBillId === bill.id && t.recurringOccurrenceDate === dateString
        )
        if (transactionIndex !== -1) {
          transactions[transactionIndex] = { ...transactions[transactionIndex], amount: roundedAmount }
          saveToStorage(STORAGE_KEYS.transactions, transactions)
          transaction = transactions[transactionIndex]
          transactionUpdated = true
        }
      }

      return { bill: updatedBill, transaction, transactionUpdated }
    },
    // Toggle paid status for a specific occurrence. The date is the stable key,
    // so repeated calls cannot create duplicate paid markers.
    toggleOccurrencePaid: (billId, occurrenceDate, paid) => {
      const bills = getFromStorage(STORAGE_KEYS.recurringBills)
      const index = bills.findIndex(b => b.id === billId)
      if (index === -1) return null

      const bill = normalizeRecurringBill(bills[index])
      const dateString = toDateOnlyString(occurrenceDate)
      if (!dateString) return { bill, transaction: null, created: false, removed: false }

      const transactions = getFromStorage(STORAGE_KEYS.transactions)
      const matchesLink = t =>
        t.recurringBillId === bill.id && t.recurringOccurrenceDate === dateString
      const linkedTransaction = transactions.find(matchesLink)
      const effectiveAmount = bill.occurrenceAmounts[dateString] ?? bill.amount
      let transaction = null
      let created = false
      let removed = false

      if (paid) {
        if (linkedTransaction) {
          transaction = linkedTransaction
        } else {
          transaction = {
            id: generateId(),
            description: bill.description,
            amount: effectiveAmount,
            type: 'expense',
            categoryId: bill.categoryId || null,
            date: dateString,
            notes: '',
            recurringBillId: bill.id,
            recurringOccurrenceDate: dateString
          }
          // Persist the expense before the paid marker so a retry can reuse it.
          saveToStorage(STORAGE_KEYS.transactions, [...transactions, transaction])
          created = true
        }
      } else if (linkedTransaction) {
        transaction = linkedTransaction
        saveToStorage(
          STORAGE_KEYS.transactions,
          transactions.filter(t => !matchesLink(t))
        )
        removed = true
      }

      const paidOccurrences = new Set(bill.paidOccurrences)
      if (paid) {
        paidOccurrences.add(dateString)
      } else {
        paidOccurrences.delete(dateString)
      }

      // Marcar captura o valor pago; desmarcar preserva o override para remarcar.
      const occurrenceAmounts = { ...bill.occurrenceAmounts }
      if (paid) {
        occurrenceAmounts[dateString] = transaction ? transaction.amount : effectiveAmount
      }

      const updatedBill = {
        ...bill,
        occurrenceAmounts,
        paidOccurrences: [...paidOccurrences].sort()
      }

      bills[index] = updatedBill
      saveToStorage(STORAGE_KEYS.recurringBills, bills)
      return { bill: updatedBill, transaction, created, removed }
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