import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildFinancialReportData } from '../src/services/excelExport.js'

const categories = [
  { id: 'c1', name: 'Salário', type: 'income', color: '#3fb950' },
  { id: 'c2', name: 'Moradia', type: 'expense', color: '#f85149' },
  { id: 'c3', name: 'Alimentação', type: 'expense', color: '#f85149' },
  { id: 'c4', name: 'Renda Fixa', type: 'investment', color: '#1f6feb' }
]
const mixed = [
  { id: 't1', description: 'Salário de dezembro', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '13º proporcional' },
  { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' },
  { id: 't3', description: 'Mercado', amount: 1200.55, type: 'expense', categoryId: 'c3', date: '2026-12-12', notes: 'Compra do mês' },
  { id: 't4', description: 'Aporte', amount: 900, type: 'investment', categoryId: 'c4', date: '2026-12-15', notes: '' },
  { id: 't5', description: 'Salário novembro', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-11-05', notes: '' },
  { id: 't6', description: 'Sem categoria', amount: 0.05, type: 'expense', categoryId: 'missing', date: '2026-12-31', notes: '' }
]

test('filtra o mês, exclui investimentos e calcula em centavos', () => {
  const report = buildFinancialReportData('2026-12', mixed, categories, new Date(2026, 11, 15, 14, 30))
  assert.equal(report.incomeCents, 500000)
  assert.equal(report.expenseCents, 320060)
  assert.equal(report.balanceCents, 179940)
  assert.equal(report.totalCount, 4)
  assert.deepEqual(report.transactions.map(t => t.id), ['t1', 't2', 't3', 't6'])
  assert.equal(report.transactions[0].amountCents, 500000)
  assert.equal(report.transactions[2].categoryName, 'Alimentação')
  assert.equal(report.transactions[2].notes, 'Compra do mês')
  assert.equal(report.transactions[3].categoryName, 'Sem categoria')
  assert.equal(report.fileName, 'Monevo_Relatorio_Financeiro_2026-12.xlsx')
  assert.equal(report.periodLabel, 'Dezembro de 2026')
  assert.match(report.generatedAtLabel, /15\/12\/2026.*14:30/)
})

test('resumo por categoria é decrescente, com contagem e participação exatas', () => {
  const report = buildFinancialReportData('2026-12', mixed, categories)
  assert.deepEqual(report.expenseGroups.map(g => [g.name, g.count, g.totalCents]), [
    ['Moradia', 1, 200000],
    ['Alimentação', 1, 120055],
    ['Sem categoria', 1, 5]
  ])
  assert.ok(Math.abs(report.expenseGroups.reduce((sum, g) => sum + g.share, 0) - 1) < 1e-12)
  assert.equal(report.expenseGroups[0].color, '#f85149')
  assert.equal(report.expenseGroups[2].color, '#8B949E')
})

test('só receitas: sem grupos de despesa e saldo positivo', () => {
  const report = buildFinancialReportData('2026-12', [mixed[0]], categories)
  assert.equal(report.incomeCents, 500000)
  assert.equal(report.expenseCents, 0)
  assert.equal(report.balanceCents, 500000)
  assert.deepEqual(report.expenseGroups, [])
})

test('só despesas: receita zero e saldo negativo', () => {
  const report = buildFinancialReportData('2026-12', [mixed[1]], categories)
  assert.equal(report.incomeCents, 0)
  assert.equal(report.expenseCents, 200000)
  assert.equal(report.balanceCents, -200000)
})

test('mês vazio: totais zerados e nenhum lançamento', () => {
  const report = buildFinancialReportData('2027-01', mixed, categories)
  assert.equal(report.totalCount, 0)
  assert.equal(report.incomeCents, 0)
  assert.equal(report.expenseCents, 0)
  assert.equal(report.balanceCents, 0)
  assert.deepEqual(report.transactions, [])
  assert.deepEqual(report.expenseGroups, [])
})

test('precisão de centavos não sofre com ponto flutuante', () => {
  const report = buildFinancialReportData('2026-12', [
    { id: 'a', description: 'A', amount: 0.1, type: 'expense', categoryId: 'c2', date: '2026-12-01', notes: '' },
    { id: 'b', description: 'B', amount: 0.2, type: 'expense', categoryId: 'c2', date: '2026-12-02', notes: '' }
  ], categories)
  assert.equal(report.expenseCents, 30)
  assert.equal(report.balanceCents, -30)
  assert.equal(report.expenseGroups[0].totalCents, 30)
})

test('rejeita período inválido', () => {
  for (const value of ['2026-13', '2026-1', '', '12-2026']) {
    assert.throws(() => buildFinancialReportData(value, mixed, categories), /Período inválido/)
  }
})