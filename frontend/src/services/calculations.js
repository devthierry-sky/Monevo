// Cálculos puros compartilhados pelas telas. Não acessam armazenamento nem rede.
// Valores monetários são agregados em centavos para evitar resíduos de float.

export const toCents = value => Math.round(Number(value || 0) * 100)
export const fromCents = cents => Number(cents || 0) / 100
export const roundMoney = value => fromCents(toCents(value))

export function getTotalByType(transactions, type) {
  const cents = (transactions || [])
    .filter(t => t.type === type)
    .reduce((sum, t) => sum + toCents(t.amount), 0)
  return fromCents(cents)
}

export function getBalance(transactions) {
  const income = getTotalByType(transactions, 'income')
  const expense = getTotalByType(transactions, 'expense')
  return roundMoney(income - expense)
}

export function getExpensesByCategory(transactions, categories) {
  const expenses = (transactions || []).filter(t => t.type === 'expense')
  const categoryMap = new Map(
    (categories || []).map(c => [c.id, { ...c, totalCents: 0 }])
  )

  expenses.forEach(t => {
    const category = categoryMap.get(t.categoryId)
    if (category) category.totalCents += toCents(t.amount)
  })

  return Array.from(categoryMap.values())
    .map(({ totalCents, ...category }) => ({ ...category, total: fromCents(totalCents) }))
    .filter(c => c.total > 0)
    .sort((a, b) => b.total - a.total)
}

export function getBudgetProgress(budgets, transactions, categories = []) {
  const categoryMap = new Map((categories || []).map(category => [category.id, category]))

  return (budgets || []).map(budget => {
    const limitCents = toCents(budget.limit)
    // Um orçamento sem categoria não pode casar com despesas sem categoria:
    // isso somaria todas elas no mesmo orçamento órfão.
    const spentCents = budget.categoryId
      ? (transactions || [])
        .filter(t => t.type === 'expense' && t.categoryId === budget.categoryId)
        .reduce((sum, t) => sum + toCents(t.amount), 0)
      : 0
    const percentage = limitCents > 0 ? (spentCents / limitCents) * 100 : 0

    return {
      ...budget,
      limit: fromCents(limitCents),
      categoryName: budget.categoryId
        ? categoryMap.get(budget.categoryId)?.name || 'Categoria desconhecida'
        : 'Sem categoria',
      spent: fromCents(spentCents),
      remaining: fromCents(limitCents - spentCents),
      percentage: Math.round(percentage),
      status: percentage >= 100 ? 'danger' : percentage >= 80 ? 'warning' : 'normal'
    }
  })
}

export function getGoalProgress(goals) {
  return (goals || []).map(goal => {
    const targetCents = toCents(goal.targetAmount)
    const currentCents = toCents(goal.currentAmount)

    return {
      ...goal,
      targetAmount: fromCents(targetCents),
      currentAmount: fromCents(currentCents),
      percentage: targetCents > 0
        ? Math.round((currentCents / targetCents) * 100)
        : 0,
      isCompleted: currentCents >= targetCents
    }
  })
}

export function getTotalInvestments(investments) {
  const cents = (investments || []).reduce((sum, inv) => sum + toCents(inv.amount), 0)
  return fromCents(cents)
}

export const calculations = {
  getTotalByType,
  getBalance,
  getExpensesByCategory,
  getBudgetProgress,
  getGoalProgress,
  getTotalInvestments
}
