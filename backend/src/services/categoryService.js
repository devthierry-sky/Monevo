import { prisma } from '../lib/prisma.js'

export async function getAllCategories() {
  return prisma.category.findMany({
    orderBy: {
      name: 'asc'
    }
  })
}

export async function getCategoryById(id) {
  return prisma.category.findUnique({
    where: { id }
  })
}

export async function createCategory(data) {
  return prisma.category.create({
    data: {
      name: data.name,
      type: data.type,
      icon: data.icon ?? null,
      color: data.color ?? null
    }
  })
}

export async function updateCategory(id, data) {
  return prisma.category.update({
    where: { id },
    data: {
      name: data.name,
      type: data.type,
      icon: data.icon,
      color: data.color
    }
  })
}

export async function deleteCategory(id) {
  return prisma.category.delete({
    where: { id }
  })
}
