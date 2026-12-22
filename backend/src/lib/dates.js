const pad2 = value => String(value).padStart(2, '0')

/**
 * Colunas DATE chegam do adaptador Prisma/pg como meia-noite UTC.
 * Usar componentes UTC mantém o dia literal independente do fuso do processo.
 */
export function formatDateOnly(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

export function parseDateOnly(value) {
  if (!value) return null
  return new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`)
}
