import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
import { buildFinancialReportData, buildFinancialWorkbook } from '../src/services/excelExport.js'

const categories = [
  { id: 'c1', name: 'Salário', type: 'income', color: '#3fb950' },
  { id: 'c2', name: 'Moradia', type: 'expense', color: '#f85149' },
  { id: 'c3', name: 'Alimentação', type: 'expense', color: '#f85149' }
]
const report = buildFinancialReportData('2026-12', [
  { id: 't1', description: 'Salário & bônus <dez>', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: 'Observação ção' },
  { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' },
  { id: 't3', description: 'Mercado', amount: 1200.55, type: 'expense', categoryId: 'c3', date: '2026-12-12', notes: 'Compra do mês' }
], categories, new Date(2026, 11, 15, 14, 30))

const unzip = data => unzipSync(buildFinancialWorkbook(data))
const sheetOf = parts => strFromU8(parts['xl/worksheets/sheet1.xml'])
const stylesOf = parts => strFromU8(parts['xl/styles.xml'])

test('empacota as partes obrigatórias e a aba correta', () => {
  const parts = unzip(report)
  for (const name of ['[Content_Types].xml', '_rels/.rels', 'docProps/core.xml', 'docProps/app.xml',
    'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']) {
    assert.ok(parts[name], `parte ausente: ${name}`)
  }
  assert.match(strFromU8(parts['xl/workbook.xml']), /name="Relatório Financeiro"/)
  assert.equal(parts['xl/media/image1.png'], undefined)
})

test('cabeçalho, indicadores, tabela e resumo ficam na ordem planejada', () => {
  const sheet = sheetOf(unzip(report))
  assert.match(sheet, /<mergeCell ref="A1:F1"\/>/)
  assert.match(sheet, /<mergeCell ref="A5:D5"\/>/)
  const filter = sheet.match(/<autoFilter ref="A(\d+):F(\d+)"\/>/)
  assert.ok(filter, 'autoFilter presente')
  assert.equal(Number(filter[2]) - Number(filter[1]), 3, 'filtro cobre cabeçalho + 3 lançamentos')
  assert.ok(sheet.indexOf('Monevo') < sheet.indexOf('Relatório Financeiro'))
  assert.ok(sheet.indexOf('Total de receitas') < sheet.indexOf('Movimentações'))
  assert.ok(sheet.indexOf('Salário &amp; bônus &lt;dez&gt;') > 0)
  assert.ok(sheet.indexOf('Aluguel') < sheet.indexOf('Mercado'))
  assert.ok(sheet.indexOf('Resumo de despesas por categoria') > sheet.indexOf('Mercado'))
  assert.match(sheet, /Observação ção/)
  assert.match(sheet, /Saldo do período/)
})

test('datas e valores usam formatos brasileiros e estilos distintos por tipo', () => {
  const parts = unzip(report)
  const styles = stylesOf(parts)
  const sheet = sheetOf(parts)
  assert.match(styles, /formatCode="R\$ #,##0\.00"/)
  assert.match(styles, /formatCode="dd\/mm\/yyyy"/)
  assert.match(styles, /formatCode="0\.0%"/)
  assert.match(styles, /rgb="FFDAFBE1"/)
  assert.match(styles, /rgb="FFFFEBE9"/)
  assert.match(sheet, /<v>46361<\/v>/)
  assert.match(sheet, /<v>46366<\/v>/)
  assert.match(sheet, /<v>1200.55<\/v>/)
})

test('gera arquivo de sample para validação externa', () => {
  const workbook = buildFinancialWorkbook(report)
  const outPath = join(tmpdir(), 'monevo-export-sample.xlsx')
  writeFileSync(outPath, Buffer.from(workbook))
  // openpyxl validation runs separately
  assert.ok(workbook.length > 0)
})

test('gera barras e pizza nativas, sem imagens', () => {
  const parts = unzip(report)
  const bar = strFromU8(parts['xl/charts/chart1.xml'])
  const pie = strFromU8(parts['xl/charts/chart2.xml'])
  const drawing = strFromU8(parts['xl/drawings/drawing1.xml'])
  const rels = strFromU8(parts['xl/drawings/_rels/drawing1.xml.rels'])

  assert.match(bar, /<c:barChart>/)
  assert.match(bar, /\$A\$5:\$A\$6/)
  assert.match(bar, /\$E\$5:\$E\$6/)
  assert.match(bar, /<c:dPt>/)
  assert.match(bar, /val="3FB950"/)
  assert.match(bar, /val="F85149"/)
  assert.match(pie, /<c:pieChart>/)
  assert.match(pie, /<c:showPercent val="1"\/>/)
  assert.match(pie, /\$A\$\d+:\$A\$\d+/)
  assert.match(pie, /<c:dPt>/)
  assert.match(pie, /val="1F6FEB"/)
  assert.match(pie, /val="3FB950"/)
  assert.equal(parts['xl/media/image1.png'], undefined)
  assert.match(drawing, /r:id="rId1"/)
  assert.match(drawing, /r:id="rId2"/)
  assert.match(rels, /Target="..\/charts\/chart1.xml"/)
  assert.match(rels, /Target="..\/charts\/chart2.xml"/)
  assert.match(strFromU8(parts['[Content_Types].xml']), /drawingml.chart\+xml/)
})

test('mês só com receitas omite a pizza e mostra mensagem', () => {
  const incomeOnly = buildFinancialReportData('2026-12', [
    { id: 'i', description: 'Salário', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '' }
  ], categories)
  const parts = unzip(incomeOnly)
  assert.ok(parts['xl/charts/chart1.xml'])
  assert.equal(parts['xl/charts/chart2.xml'], undefined)
  assert.doesNotMatch(strFromU8(parts['[Content_Types].xml']), /chart2\.xml/)
  assert.match(sheetOf(parts), /Nenhuma despesa no período\./)
})

test('mês vazio não gera gráficos nem drawing', () => {
  const empty = buildFinancialReportData('2027-01', [], categories)
  const parts = unzip(empty)
  assert.equal(parts['xl/charts/chart1.xml'], undefined)
  assert.equal(parts['xl/drawings/drawing1.xml'], undefined)
  assert.match(sheetOf(parts), /Nenhuma receita ou despesa registrada neste período\./)
  assert.match(sheetOf(parts), /Nenhuma despesa no período\./)
})