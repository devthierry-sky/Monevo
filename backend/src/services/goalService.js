import { prisma } from '../lib/prisma.js'
import { formatDateOnly } from '../lib/dates.js'

function serializeGoal(goal) {
  if (!goal) return null

  return {
    ...goal,
    targetAmount: Number(goal.targetAmount),
    currentAmount: Number(goal.currentAmount),
    deadline: formatDateOnly(goal.deadline)
  }
}

export async function getAllGoals() {
  const goals = await prisma.goal.findMany({
    orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }]
  })

  return goals.map(serializeGoal)
}

export async function getGoalById(id) {
  const goal = await prisma.goal.findUnique({
    where: { id }
  })

  return serializeGoal(goal)
}

export async function createGoal(data) {
  const goal = await prisma.goal.create({
    data: {
      name: data.name,
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount ?? 0,
      deadline: new Date(`${data.deadline}T00:00:00.000Z`),
      categoryId: data.categoryId ?? null
    }
  })

  return serializeGoal(goal)
}

export async function updateGoal(id, data) {
  const goal = await prisma.goal.update({
    where: { id },
    data: {
      name: data.name,
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount,
      deadline: new Date(`${data.deadline}T00:00:00.000Z`),
      categoryId: data.categoryId ?? null
    }
  })

  return serializeGoal(goal)
}

export async function deleteGoal(id) {
  return prisma.goal.delete({
    where: { id }
  })
}
