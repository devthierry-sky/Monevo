/**
 * Centralized Transaction Filtering & Search Service
 * Single source of truth for all transaction filtering logic
 */

// import { dataService } from './dataService' // Currently unused, kept for future API integration

// Filter types
export const TRANSACTION_TYPES = [
  { value: 'all', label: 'Todos' },
  { value: 'income', label: 'Receitas' },
  { value: 'expense', label: 'Despesas' },
  { value: 'investment', label: 'Investimentos' }
]

// Sort options
export const SORT_OPTIONS = [
  { value: 'date', label: 'Data' },
  { value: 'amount', label: 'Valor' },
  { value: 'description', label: 'Descrição' }
]

// Default filter state
export const createDefaultFilters = () => ({
  monthYear: getCurrentMonthYear(),
  type: 'all',
  category: 'all',
  search: '',
  sortBy: 'date',
  sortOrder: 'desc',
  valueRange: { min: '', max: '' }
})

function getCurrentMonthYear() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Apply all filters to a transaction list
 * @param {Array} transactions - Raw transactions array
 * @param {Object} filters - Filter state
 * @param {Array} categories - Categories for name lookup
 * @returns {Array} Filtered and sorted transactions
 */
export function applyTransactionFilters(transactions, filters, categories = []) {
  let result = [...transactions]

  // 1. Period filter (monthYear)
  if (filters.monthYear) {
    result = result.filter(t => t.date.startsWith(filters.monthYear))
  }

  // 2. Type filter
  if (filters.type && filters.type !== 'all') {
    result = result.filter(t => t.type === filters.type)
  }

  // 3. Category filter
  if (filters.category && filters.category !== 'all') {
    result = result.filter(t => t.categoryId === filters.category)
  }

  // 4. Search query (description, notes, category name)
  if (filters.search && filters.search.trim()) {
    const query = filters.search.trim().toLowerCase()
    const categoryMap = new Map(categories.map(c => [c.id, c.name.toLowerCase()]))

    result = result.filter(t => {
      const descMatch = t.description.toLowerCase().includes(query)
      const notesMatch = t.notes?.toLowerCase().includes(query) ?? false
      const categoryMatch = t.categoryId ? categoryMap.get(t.categoryId)?.includes(query) ?? false : false
      return descMatch || notesMatch || categoryMatch
    })
  }

  // 5. Value range filter
  if (filters.valueRange) {
    const min = filters.valueRange.min !== '' ? Number(filters.valueRange.min) : null
    const max = filters.valueRange.max !== '' ? Number(filters.valueRange.max) : null

    if (min !== null) {
      result = result.filter(t => t.amount >= min)
    }
    if (max !== null) {
      result = result.filter(t => t.amount <= max)
    }
  }

  // 6. Sorting
  const sortBy = filters.sortBy || 'date'
  const sortOrder = filters.sortOrder || 'desc'

  result.sort((a, b) => {
    let aVal = a[sortBy]
    let bVal = b[sortBy]

    if (sortBy === 'date') {
      aVal = new Date(aVal).getTime()
      bVal = new Date(bVal).getTime()
    } else if (sortBy === 'amount') {
      aVal = Number(aVal)
      bVal = Number(bVal)
    } else {
      aVal = String(aVal).toLowerCase()
      bVal = String(bVal).toLowerCase()
    }

    if (sortOrder === 'asc') {
      return aVal > bVal ? 1 : -1
    }
    return aVal < bVal ? 1 : -1
  })

  return result
}

/**
 * Get available categories based on type filter
 * @param {Array} categories - All categories
 * @param {String} typeFilter - Current type filter
 * @returns {Array} Filtered categories
 */
export function getAvailableCategories(categories, typeFilter) {
  if (typeFilter === 'all') return categories
  return categories.filter(c => c.type === typeFilter)
}

/**
 * Calculate summary totals for a transaction set
 * @param {Array} transactions - Transactions to summarize
 * @returns {Object} Summary totals
 */
export function calculateTransactionSummary(transactions) {
  return {
    income: transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0),
    expense: transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0),
    investment: transactions
      .filter(t => t.type === 'investment')
      .reduce((sum, t) => sum + t.amount, 0)
  }
}

/**
 * Get unique month-year values from transactions for period selector
 * @param {Array} transactions - All transactions
 * @returns {Array} Sorted month-year strings (newest first)
 */
export function getAvailablePeriods(transactions) {
  const periods = new Set()
  transactions.forEach(t => {
    periods.add(t.date.slice(0, 7))
  })
  return Array.from(periods).sort((a, b) => b.localeCompare(a))
}

/**
 * Check if any filters are active (non-default)
 * @param {Object} filters - Current filter state
 * @returns {Boolean}
 */
export function hasActiveFilters(filters) {
  return (
    filters.type !== 'all' ||
    filters.category !== 'all' ||
    (filters.search && filters.search.trim()) ||
    filters.valueRange.min !== '' ||
    filters.valueRange.max !== '' ||
    filters.sortBy !== 'date' ||
    filters.sortOrder !== 'desc'
  )
}

/**
 * Reset filters to defaults, preserving monthYear
 * @param {Object} filters - Current filter state
 * @returns {Object} Reset filters
 */
export function resetFilters(filters) {
  return {
    ...createDefaultFilters(),
    monthYear: filters.monthYear
  }
}