import { prisma } from '../src/lib/prisma.js'

export function unique(prefix) {
  return `${prefix}-${crypto.randomUUID()}`
}

// Remove apenas registros criados pelo próprio teste (escopo por categoria).
export async function cleanupCategory(categoryId) {
  if (!categoryId) return
  await prisma.transaction.deleteMany({ where: { categoryId } })
  await prisma.budget.deleteMany({ where: { categoryId } })
  await prisma.goal.deleteMany({ where: { categoryId } })
  await prisma.recurringBill.deleteMany({ where: { categoryId } })
  await prisma.category.deleteMany({ where: { id: categoryId } })
}

export async function cleanupRecurringBill(billId) {
  if (!billId) return
  await prisma.transaction.deleteMany({ where: { recurringBillId: billId } })
  await prisma.recurringBill.deleteMany({ where: { id: billId } })
}

export async function cleanupInvestment(investmentId) {
  if (!investmentId) return
  await prisma.transaction.deleteMany({ where: { investmentId } })
  await prisma.investment.deleteMany({ where: { id: investmentId } })
}
