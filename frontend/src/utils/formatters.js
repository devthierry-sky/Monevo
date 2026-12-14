export const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

export const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
})

export const monthYearFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric'
})

export function formatCurrency(value) {
  return currencyFormatter.format(value)
}

export function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`)
  return dateFormatter.format(date)
}

export function formatMonthYear(monthYearString) {
  const [year, month] = monthYearString.split('-')
  const date = new Date(`${year}-${month}-01T00:00:00`)
  return monthYearFormatter.format(date)
}

export function parseMonthYear(monthYearString) {
  const [year, month] = monthYearString.split('-')
  return { year: parseInt(year), month: parseInt(month) }
}

export function getCurrentMonthYear() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function getMonthName(monthNumber) {
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ]
  return months[monthNumber - 1]
}

export function getMonthShortName(monthNumber) {
  const months = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ]
  return months[monthNumber - 1]
}