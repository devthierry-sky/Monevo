// Regras puras de recorrência: datas, normalização e geração de ocorrências.
// Recebem as contas e movimentações já carregadas; não acessam storage nem rede.

export const RECURRING_FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'yearly']

const DAYS_BY_FREQUENCY = { weekly: 7, biweekly: 14 }
const MONTHS_BY_FREQUENCY = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 }
const ONE_DAY_MS = 24 * 60 * 60 * 1000

export function pad2(value) {
  return String(value).padStart(2, '0')
}

export function parseDateOnly(value) {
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

export function toDateOnlyString(value) {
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

export function normalizeFrequency(frequency) {
  return RECURRING_FREQUENCIES.includes(frequency) ? frequency : 'monthly'
}

export function addRecurringPeriod(date, frequency, preferredDay) {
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
export function normalizeRecurringBill(bill) {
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
  const occurrences = Array.isArray(bill.occurrences) ? bill.occurrences : null
  const paidOccurrences = occurrences
    ? [...new Set(
        occurrences
          .filter(occurrence => occurrence.isPaid)
          .map(occurrence => toDateOnlyString(occurrence.dueDate))
          .filter(Boolean)
      )].sort()
    : Array.isArray(bill.paidOccurrences)
      ? [...new Set(bill.paidOccurrences.map(item => toDateOnlyString(item)).filter(Boolean))]
      : []

  let legacyStatusMigrated = bill.legacyStatusMigrated === true
  if (!occurrences && !legacyStatusMigrated) {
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

  if (occurrences) {
    for (const occurrence of occurrences) {
      const dateString = toDateOnlyString(occurrence.dueDate)
      const amount = Number(occurrence.amount)
      if (dateString && Number.isFinite(amount) && amount > 0) {
        occurrenceAmounts[dateString] = amount
      }
    }
  } else if (bill.occurrenceAmounts && typeof bill.occurrenceAmounts === 'object' && !Array.isArray(bill.occurrenceAmounts)) {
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

/**
 * Returns the amount that applies to one occurrence: the per-occurrence
 * override, the bill's default amount, or the linked expense when it is paid.
 */
export function getOccurrenceAmount(bill, dateString, linkedTransactions = []) {
  if (bill.paidOccurrences.includes(dateString)) {
    const linked = linkedTransactions.find(
      t => t.recurringBillId === bill.id && t.recurringOccurrenceDate === dateString
    )
    if (linked) return Number(linked.amount)
  }
  return bill.occurrenceAmounts[dateString] ?? Number(bill.amount)
}

export function generateBillOccurrences(bill, periodStart, periodEnd, linkedTransactions = []) {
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

export function getUpcomingOccurrences(bills, transactions, days = 15, referenceDate = new Date()) {
  const from = parseDateOnly(referenceDate) || parseDateOnly(new Date())
  const numericDays = Number(days)
  const to = addDays(from, Number.isFinite(numericDays) ? Math.max(numericDays, 0) : 0)
  const occurrences = []

  ;(bills || []).forEach(bill => {
    occurrences.push(...generateBillOccurrences(bill, from, to, transactions || []))
  })

  const uniqueOccurrences = new Map(occurrences.map(item => [item.id, item]))
  return [...uniqueOccurrences.values()].sort(
    (a, b) => new Date(`${a.dueDate}T00:00:00`) - new Date(`${b.dueDate}T00:00:00`)
  )
}

export function getNextOccurrenceForBill(bill, transactions, referenceDate = new Date()) {
  if (!bill) return null
  const from = parseDateOnly(referenceDate) || parseDateOnly(new Date())
  const occurrences = generateBillOccurrences(bill, from, addDays(from, 400), transactions || [])
  return occurrences[0] || null
}

export function getBillOccurrences(bill, transactions, periodStart, periodEnd) {
  if (!bill) return []
  return generateBillOccurrences(bill, periodStart, periodEnd, transactions || [])
}

// Compatibility wrapper around the shared occurrence generator.
export function generateOccurrences(bill, startDate, endDate, periodStart, periodEnd, transactions = []) {
  const mergedBill = {
    ...bill,
    startDate: toDateOnlyString(startDate) || bill.startDate,
    endDate: endDate === undefined ? bill.endDate : toDateOnlyString(endDate)
  }
  const from = periodStart || mergedBill.startDate || new Date()
  const to = periodEnd || endDate || addRecurringPeriod(from, mergedBill.frequency)
  return generateBillOccurrences(mergedBill, from, to, transactions)
}
