import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { buildFinancialReportData, buildFinancialWorkbook } from '../src/services/excelExport.js'

const categories = [
  { id: 'c1', name: 'Salário', type: 'income', color: '#3fb950' },
  { id: 'c2', name: 'Moradia', type: 'expense', color: '#f85149' },
  { id: 'c3', name: 'Alimentação', type: 'expense', color: '#f85149' },
  { id: 'c4', name: 'Transporte', type: 'expense', color: '#f85149' }
]

const baseTransactions = [
  { id: 't1', description: 'Salário', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '' },
  { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' },
  { id: 't3', description: 'Mercado', amount: 1200.55, type: 'expense', categoryId: 'c3', date: '2026-12-12', notes: 'Compra do mês' }
]

const buildParts = (monthYear, transactions) => unzipSync(
  buildFinancialWorkbook(buildFinancialReportData(monthYear, transactions, categories))
)
const sheetOf = parts => strFromU8(parts['xl/worksheets/sheet1.xml'])
const stylesOf = parts => strFromU8(parts['xl/styles.xml'])
const drawingOf = parts => strFromU8(parts['xl/drawings/drawing1.xml'])
const barOf = parts => strFromU8(parts['xl/charts/chart1.xml'])
const pieOf = parts => strFromU8(parts['xl/charts/chart2.xml'])

const anchorsOf = drawing => [...drawing.matchAll(
  /<xdr:absoluteAnchor>\s*<xdr:pos x="(\d+)" y="(\d+)"\/>\s*<xdr:ext cx="(\d+)" cy="(\d+)"\/>/g
)].map(m => ({ x: +m[1], y: +m[2], cx: +m[3], cy: +m[4] }))

const EMU_PER_PX = 9525

test('os dois gráficos ficam lado a lado, alinhados no topo e sem sobreposição', () => {
  const parts = buildParts('2026-12', baseTransactions)
  const anchors = anchorsOf(drawingOf(parts))
  assert.equal(anchors.length, 2)
  const [bar, pie] = anchors
  assert.equal(bar.y, pie.y, 'mesmo alinhamento vertical')
  assert.equal(bar.cy, pie.cy, 'mesma altura')
  assert.equal(bar.cx, pie.cx, 'mesma largura')
  assert.ok(pie.x >= bar.x + bar.cx, 'pizza começa depois do fim das barras')
  assert.ok(bar.cx > 300 * EMU_PER_PX, 'gráfico com largura razoável')
  assert.ok(pie.cy > 200 * EMU_PER_PX, 'gráfico com altura razoável')

  // As bordas dos gráficos coincidem com a largura total das colunas A:F.
  const sheet = sheetOf(parts)
  const totalPx = [...sheet.matchAll(/<col min="\d+" max="\d+" width="([\d.]+)" customWidth="1"\/>/g)]
    .map(m => Math.trunc(Number(m[1]) * 7 + 0.4921875) + 5)
    .reduce((sum, width) => sum + width, 0)
  assert.equal(bar.x, 0, 'borda esquerda alinhada com a coluna A')
  const rightEdgePx = (pie.x + pie.cx) / EMU_PER_PX
  assert.equal(rightEdgePx, totalPx, 'borda direita exatamente na largura total A:F')
})

test('sem congelamento ou divisão de painéis e com rolagem livre', () => {
  const sheet = sheetOf(buildParts('2026-12', baseTransactions))
  assert.doesNotMatch(sheet, /<pane\b/)
  assert.doesNotMatch(sheet, /state="frozen"/)
  assert.doesNotMatch(sheet, /xSplit|ySplit/)
  assert.match(sheet, /<sheetView [^>]*workbookViewId="0"/)
})

test('a seção de movimentações fica logo abaixo dos gráficos, sem gap artificial', () => {
  const parts = buildParts('2026-12', baseTransactions)
  const drawing = drawingOf(parts)
  const sheet = sheetOf(parts)
  const [bar] = anchorsOf(drawing)
  const sectionRow = Number(sheet.match(/<row r="(\d+)"[^>]*><c r="A\d+" s="3"[^>]*><is><t xml:space="preserve">Movimentações<\/t>/)?.[1])
  assert.ok(Number.isInteger(sectionRow), 'linha da seção Movimentações encontrada')
  // Linhas 1-9 somam 240px; a partir da linha 10 cada linha padrão tem 20px.
  const sectionTopPx = 240 + (sectionRow - 10) * 20
  const chartBottomPx = (bar.y + bar.cy) / EMU_PER_PX
  const gapPx = sectionTopPx - chartBottomPx
  assert.ok(gapPx >= 0 && gapPx <= 40, `gap de ${gapPx}px entre gráficos e movimentações`)
})

test('o resumo por categoria fica imediatamente abaixo da tabela de movimentações', () => {
  const sheet = sheetOf(buildParts('2026-12', baseTransactions))
  const filter = sheet.match(/<autoFilter ref="A(\d+):F(\d+)"\/>/)
  assert.ok(filter, 'autoFilter presente')
  const dataEndRow = Number(filter[2])
  const summaryRow = Number(sheet.match(/<row r="(\d+)"[^>]*><c r="A\d+" s="3"[^>]*><is><t xml:space="preserve">Resumo de despesas por categoria<\/t>/)?.[1])
  assert.equal(summaryRow, dataEndRow + 2, 'uma linha de respiro entre tabela e resumo')
})

test('barras: título, categorias Receitas/Despesas, valores nos rótulos e eixo em R$', () => {
  const bar = barOf(buildParts('2026-12', baseTransactions))
  assert.match(bar, /<c:title>/)
  assert.match(bar, /<c:overlay val="0"\/>/)
  assert.match(bar, /<c:showVal val="1"\/>/)
  assert.match(bar, /<c:dLblPos val="outEnd"\/>/)
  assert.match(bar, /<c:showCatName val="0"\/>/)
  assert.match(bar, /<c:showSerName val="0"\/>/)
  assert.match(bar, /<c:v>Receitas<\/c:v>/)
  assert.match(bar, /<c:v>Despesas<\/c:v>/)
  assert.match(bar, /<c:numFmt formatCode="R\$ #,##0\.00" sourceLinked="0"\/>/)
  assert.doesNotMatch(bar, /<c:legend/)
  assert.match(bar, /<c:roundedCorners val="0"\/>/)
})

test('pizza: apenas percentual nas etiquetas, nomes só na legenda e sem descrição automática', () => {
  const pie = pieOf(buildParts('2026-12', baseTransactions))
  assert.match(pie, /<c:showPercent val="1"\/>/)
  assert.match(pie, /<c:showVal val="0"\/>/)
  assert.match(pie, /<c:showCatName val="0"\/>/)
  assert.match(pie, /<c:showSerName val="0"\/>/)
  assert.doesNotMatch(pie, /Despesas por categoria/)
  assert.match(pie, /<c:legend>/)
  assert.match(pie, /<c:legendPos val="r"\/>/)
  assert.match(pie, /<c:overlay val="0"\/>/)
  assert.match(pie, /<c:dPt>/)
})

test('uma única categoria de despesa gera uma fatia com percentual', () => {
  const parts = buildParts('2026-12', [
    { id: 't1', description: 'Salário', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '' },
    { id: 't2', description: 'Aluguel', amount: 2000, type: 'expense', categoryId: 'c2', date: '2026-12-10', notes: '' }
  ])
  const pie = pieOf(parts)
  const slices = [...pie.matchAll(/<c:dPt>/g)].length
  assert.equal(slices, 1)
  assert.match(pie, /<c:showPercent val="1"\/>/)
})

test('várias categorias de despesa geram uma fatia por categoria', () => {
  const parts = buildParts('2026-12', baseTransactions)
  const pie = pieOf(parts)
  const slices = [...pie.matchAll(/<c:dPt>/g)].length
  assert.equal(slices, 2)
})

test('descrições e observações longas aumentam a altura da linha e usam wrap', () => {
  const longText = 'Descrição muito longa '.repeat(8).trim()
  const parts = buildParts('2026-12', [
    { id: 't1', description: longText, amount: 100, type: 'expense', categoryId: 'c2', date: '2026-12-05', notes: longText }
  ])
  const sheet = sheetOf(parts)
  const rowMatch = sheet.match(/<row r="(\d+)" ht="([\d.]+)" customHeight="1"><c r="A\d+" s="18">/)
  assert.ok(rowMatch, 'linha de dados com altura customizada')
  assert.ok(Number(rowMatch[2]) > 15, `altura ${rowMatch?.[2]} maior que uma linha padrão`)
  assert.match(stylesOf(parts), /wrapText="1"/)
})

test('a última linha do resumo tem todas as células com borda inferior', () => {
  const parts = buildParts('2026-12', baseTransactions)
  const sheet = sheetOf(parts)
  const styles = stylesOf(parts)

  const summaryDataRows = [...sheet.matchAll(/<row r="(\d+)" ht="18" customHeight="1">(.*?)<\/row>/g)]
  assert.ok(summaryDataRows.length >= 1)
  const lastRow = summaryDataRows[summaryDataRows.length - 1]
  const cells = [...lastRow[2].matchAll(/<c r="([A-F])\d+"(?: s="(\d+)")?/g)]
    .map(m => ({ column: m[1], style: m[2] }))
  assert.deepEqual(cells.map(c => c.column), ['A', 'B', 'C', 'D', 'E', 'F'])
  assert.ok(cells.every(c => c.style !== undefined), 'todas as células com estilo explícito')

  const xfs = styles.match(/<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/)[1].match(/<xf [^>]*>/g)
  const borders = styles.match(/<borders count="\d+">([\s\S]*?)<\/borders>/)[1].match(/<border>[\s\S]*?<\/border>/g)
  for (const cell of cells) {
    const borderId = Number(xfs[Number(cell.style)].match(/borderId="(\d+)"/)[1])
    assert.ok(borderId > 0, `célula ${cell.column} sem borda`)
    assert.match(borders[borderId], /<bottom style="thin">/, `célula ${cell.column} sem borda inferior`)
  }
})

test('sem linhas duplicadas e sem merges sobrepostos (inclusive mês vazio)', () => {
  for (const transactions of [baseTransactions, []]) {
    const sheet = sheetOf(buildParts('2026-12', transactions))
    const rowNumbers = [...sheet.matchAll(/<row r="(\d+)"/g)].map(m => Number(m[1]))
    assert.equal(new Set(rowNumbers).size, rowNumbers.length, 'linhas duplicadas')

    const merges = [...sheet.matchAll(/<mergeCell ref="([A-F])(\d+):([A-F])(\d+)"\/>/g)]
      .map(m => ({ fromCol: m[1], fromRow: Number(m[2]), toCol: m[3], toRow: Number(m[4]) }))
    const colIndex = col => col.charCodeAt(0)
    for (let i = 0; i < merges.length; i++) {
      for (let j = i + 1; j < merges.length; j++) {
        const a = merges[i]
        const b = merges[j]
        const overlap = a.fromRow <= b.toRow && b.fromRow <= a.toRow &&
          colIndex(a.fromCol) <= colIndex(b.toCol) && colIndex(b.fromCol) <= colIndex(a.toCol)
        assert.ok(!overlap, `merges sobrepostos: ${a.fromCol}${a.fromRow}:${a.toCol}${a.toRow} x ${b.fromCol}${b.fromRow}:${b.toCol}${b.toRow}`)
      }
    }
  }
})

test('mês só com receitas: gráfico de barras ocupa a largura inteira, sem pizza', () => {
  const parts = buildParts('2026-12', [
    { id: 'i', description: 'Salário', amount: 5000, type: 'income', categoryId: 'c1', date: '2026-12-05', notes: '' }
  ])
  const anchors = anchorsOf(drawingOf(parts))
  assert.equal(anchors.length, 1)
  const sheet = sheetOf(parts)
  const totalPx = [...sheet.matchAll(/<col min="\d+" max="\d+" width="([\d.]+)" customWidth="1"\/>/g)]
    .map(m => Math.trunc(Number(m[1]) * 7 + 0.4921875) + 5)
    .reduce((sum, width) => sum + width, 0)
  assert.equal((anchors[0].x + anchors[0].cx) / EMU_PER_PX, totalPx)
  assert.equal(parts['xl/charts/chart2.xml'], undefined)
})

test('500 movimentações são exportadas sem limite e com filtro correto', () => {
  const transactions = Array.from({ length: 500 }, (_, index) => ({
    id: `t${index}`,
    description: `Movimentação ${index + 1}`,
    amount: 10 + index,
    type: index % 2 === 0 ? 'income' : 'expense',
    categoryId: index % 3 === 0 ? 'c2' : 'c3',
    date: '2026-12-01',
    notes: index % 10 === 0 ? 'Observação com algum texto' : ''
  }))
  const parts = buildParts('2026-12', transactions)
  const sheet = sheetOf(parts)
  const filter = sheet.match(/<autoFilter ref="A(\d+):F(\d+)"\/>/)
  assert.ok(filter)
  assert.equal(Number(filter[2]) - Number(filter[1]), 500)
  const dataRows = [...sheet.matchAll(/<row r="(\d+)"[^>]*><c r="A\d+" s="18">/g)].length
  assert.equal(dataRows, 500)
  assert.ok(parts['xl/charts/chart1.xml'])
  assert.ok(parts['xl/charts/chart2.xml'])
})
