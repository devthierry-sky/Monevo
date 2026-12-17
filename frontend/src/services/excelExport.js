import { strToU8, zipSync } from 'fflate'
import { formatMonthYear } from '../utils/formatters.js'

export const EXPORT_SHEET_NAME = 'Relatório Financeiro'

function validateMonthYear(monthYear) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthYear)) {
    throw new Error('Período inválido para exportação.')
  }
}

function toCents(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return Math.round(num * 100)
}

function getCategoryName(categories, categoryId) {
  if (!categoryId) return 'Sem categoria'
  const cat = categories.find(c => c.id === categoryId)
  return cat ? cat.name : 'Sem categoria'
}

function getCategoryColor(categories, categoryId) {
  if (!categoryId) return '#8B949E'
  const cat = categories.find(c => c.id === categoryId)
  return cat ? cat.color : '#8B949E'
}

export function buildFinancialReportData(monthYear, transactions, categories, now = new Date()) {
  validateMonthYear(monthYear)

  const monthTransactions = transactions
    .filter(t => t.date.startsWith(monthYear))
    .filter(t => t.type === 'income' || t.type === 'expense')

  const reportTransactions = monthTransactions
    .map(t => {
      const amountCents = toCents(t.amount)
      if (amountCents === null) return null
      return {
        id: t.id,
        date: t.date,
        description: t.description,
        type: t.type,
        categoryId: t.categoryId,
        categoryName: getCategoryName(categories, t.categoryId),
        amountCents,
        notes: t.notes || ''
      }
    })
    .filter(Boolean)

  reportTransactions.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date)
    if (dateCmp !== 0) return dateCmp
    return a.description.localeCompare(b.description, 'pt-BR')
  })

  const incomeCents = reportTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amountCents, 0)

  const expenseCents = reportTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amountCents, 0)

  const balanceCents = incomeCents - expenseCents

  const expenseGroupsMap = new Map()
  for (const t of reportTransactions) {
    if (t.type !== 'expense') continue
    const key = t.categoryId || 'sem-categoria'
    const existing = expenseGroupsMap.get(key) || { totalCents: 0, count: 0, name: t.categoryName, color: getCategoryColor(categories, t.categoryId) }
    expenseGroupsMap.set(key, {
      totalCents: existing.totalCents + t.amountCents,
      count: existing.count + 1,
      name: existing.name,
      color: existing.color
    })
  }

  const expenseGroups = Array.from(expenseGroupsMap.entries())
    .map(([key, g]) => ({
      key,
      name: g.name,
      count: g.count,
      totalCents: g.totalCents,
      share: expenseCents > 0 ? g.totalCents / expenseCents : 0,
      color: g.color
    }))
    .sort((a, b) => {
      const diff = b.totalCents - a.totalCents
      if (diff !== 0) return diff
      return a.name.localeCompare(b.name, 'pt-BR')
    })

  const periodLabel = formatMonthYear(monthYear).charAt(0).toUpperCase() + formatMonthYear(monthYear).slice(1)
  const generatedAtLabel = now.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const fileName = `Monevo_Relatorio_Financeiro_${monthYear}.xlsx`

  return {
    monthYear,
    periodLabel,
    generatedAtLabel,
    fileName,
    transactions: reportTransactions,
    incomeCents,
    expenseCents,
    balanceCents,
    expenseGroups,
    totalCount: reportTransactions.length
  }
}

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const DOC_REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const CONTENT_TYPES_NS = 'http://schemas.openxmlformats.org/package/2006/content-types'
const CORE_NS = 'http://schemas.openxmlformats.org/package/2006/metadata/core-properties'
const DC_NS = 'http://purl.org/dc/elements/1.1/'
const DCTERMS_NS = 'http://purl.org/dc/terms/'
const DCMITYPE_NS = 'http://purl.org/dc/dcmitype/'
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance'
const EXT_PROPS_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties'
const DRAWING_NS = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing'
const DRAWING_MAIN_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const CHART_NS = 'http://schemas.openxmlformats.org/drawingml/2006/chart'

const PIE_PALETTE = ['1F6FEB', '3FB950', 'F0883E', 'A371F7', '39C5CF', 'DB6D28', 'F85149', '8B949E']

// Área dos gráficos: dois gráficos lado a lado, ancorados em posições absolutas (EMU).
// A largura dos gráficos é a referência da planilha: as colunas são distribuídas para
// somar exatamente CHART_LAYOUT.chartWidthPx * 2 + gap e todas as seções usam A:F.
const CHART_LAYOUT = {
  firstRow: 10,            // linha (1-based) onde a área dos gráficos começa
  chartWidthPx: 560,       // largura fixa de cada gráfico (referência do relatório)
  gapPx: 16,               // espaço horizontal entre os dois gráficos
  minHeightPx: 260,
  maxHeightPx: 380,
  heightRatio: 0.62        // altura proporcional à largura do gráfico
}

const EMU_PER_PIXEL = 9525
const DEFAULT_ROW_HEIGHT_PX = 20 // 15pt ≈ 20px

const EMPTY_PERIOD_MESSAGE = 'Nenhuma receita ou despesa registrada neste período.'
const NO_EXPENSE_MESSAGE = 'Nenhuma despesa no período.'

const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30)
const MS_PER_DAY = 24 * 60 * 60 * 1000

const NUM_FMT = {
  currency: 164,
  date: 165,
  percent: 166
}

// Ids fixos de cellXfs. A ordem de CELL_XFS deve espelhar este mapa.
const STYLE = {
  title: 1,
  subtitle: 2,
  section: 3,
  label: 4,
  currency: 5,
  currencyIncome: 6,
  currencyExpense: 7,
  date: 8,
  tableHeader: 9,
  text: 10,
  typeIncome: 11,
  typeExpense: 12,
  valueIncome: 13,
  valueExpense: 14,
  percent: 15,
  message: 16,
  count: 17,
  dateCell: 18
}

// Larguras das colunas são distribuídas para ocupar a largura dos gráficos.
const LAYOUT = {
  titleRow: 1,
  subtitleRow: 2,
  metaRow: 3,
  indicatorRows: [5, 6, 7],
  chartsSectionRow: 9
}

const ROW_HEIGHTS_BEFORE_CHARTS = [30, 22, 18, 15, 20, 20, 20, 15, 20] // linhas 1-9

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']

const FONTS = [
  '<font><sz val="11"/><color rgb="FF24292F"/><name val="Calibri"/><family val="2"/></font>',
  '<font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
  '<font><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
  '<font><b/><sz val="11"/><color rgb="FF24292F"/><name val="Calibri"/><family val="2"/></font>',
  '<font><b/><sz val="11"/><color rgb="FF3FB950"/><name val="Calibri"/><family val="2"/></font>',
  '<font><b/><sz val="11"/><color rgb="FFF85149"/><name val="Calibri"/><family val="2"/></font>',
  '<font><i/><sz val="11"/><color rgb="FF8B949E"/><name val="Calibri"/><family val="2"/></font>'
]

const FILLS = [
  '<fill><patternFill patternType="none"/></fill>',
  '<fill><patternFill patternType="gray125"/></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FF0D1117"/><bgColor indexed="64"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FF161B22"/><bgColor indexed="64"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FF1F6FEB"/><bgColor indexed="64"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FFDAFBE1"/><bgColor indexed="64"/></patternFill></fill>',
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFFEBE9"/><bgColor indexed="64"/></patternFill></fill>'
]

const BORDERS = [
  '<border><left/><right/><top/><bottom/><diagonal/></border>',
  '<border><left/><right/><top/><bottom style="thin"><color rgb="FF1F6FEB"/></bottom><diagonal/></border>',
  '<border><left style="thin"><color rgb="FFD0D7DE"/></left><right style="thin"><color rgb="FFD0D7DE"/></right><top style="thin"><color rgb="FFD0D7DE"/></top><bottom style="thin"><color rgb="FFD0D7DE"/></bottom><diagonal/></border>'
]

function styleXf({ numFmtId = 0, fontId = 0, fillId = 0, borderId = 0, horizontal, vertical, wrapText } = {}) {
  const attrs = [`numFmtId="${numFmtId}"`, `fontId="${fontId}"`, `fillId="${fillId}"`, `borderId="${borderId}"`, 'xfId="0"']
  if (numFmtId) attrs.push('applyNumberFormat="1"')
  if (fontId) attrs.push('applyFont="1"')
  if (fillId) attrs.push('applyFill="1"')
  if (borderId) attrs.push('applyBorder="1"')

  let alignment = ''
  if (horizontal || vertical || wrapText) {
    attrs.push('applyAlignment="1"')
    const alignmentAttrs = []
    if (horizontal) alignmentAttrs.push(`horizontal="${horizontal}"`)
    if (vertical) alignmentAttrs.push(`vertical="${vertical}"`)
    if (wrapText) alignmentAttrs.push('wrapText="1"')
    alignment = `<alignment ${alignmentAttrs.join(' ')}/>`
  }

  return `<xf ${attrs.join(' ')}>${alignment}</xf>`
}

const CELL_XFS = [
  styleXf(),
  styleXf({ fontId: 1, fillId: 2, horizontal: 'left', vertical: 'center' }),
  styleXf({ fontId: 2, fillId: 3, horizontal: 'left', vertical: 'center' }),
  styleXf({ fontId: 3, fillId: 4, horizontal: 'left', vertical: 'center' }),
  styleXf({ fontId: 4, horizontal: 'left', vertical: 'center' }),
  styleXf({ numFmtId: NUM_FMT.currency, horizontal: 'right' }),
  styleXf({ numFmtId: NUM_FMT.currency, fontId: 5, horizontal: 'right' }),
  styleXf({ numFmtId: NUM_FMT.currency, fontId: 6, horizontal: 'right' }),
  styleXf({ numFmtId: NUM_FMT.date, horizontal: 'center' }),
  styleXf({ fontId: 3, fillId: 3, borderId: 1, horizontal: 'center', vertical: 'center', wrapText: true }),
  styleXf({ borderId: 2, horizontal: 'left', vertical: 'top', wrapText: true }),
  styleXf({ fontId: 5, fillId: 5, borderId: 2, horizontal: 'center', vertical: 'center' }),
  styleXf({ fontId: 6, fillId: 6, borderId: 2, horizontal: 'center', vertical: 'center' }),
  styleXf({ numFmtId: NUM_FMT.currency, fontId: 5, borderId: 2, horizontal: 'right', vertical: 'top' }),
  styleXf({ numFmtId: NUM_FMT.currency, fontId: 6, borderId: 2, horizontal: 'right', vertical: 'top' }),
  styleXf({ numFmtId: NUM_FMT.percent, borderId: 2, horizontal: 'right', vertical: 'top' }),
  styleXf({ fontId: 7, horizontal: 'center', vertical: 'center', wrapText: true }),
  styleXf({ borderId: 2, horizontal: 'center', vertical: 'top' }),
  styleXf({ numFmtId: NUM_FMT.date, borderId: 2, horizontal: 'center', vertical: 'top' })
]

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function xmlTextCell(ref, text, style) {
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`
}

function formatNumber(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0'
  return String(Math.round(num * 1e6) / 1e6)
}

function numberCell(ref, value, style) {
  return `<c r="${ref}" s="${style}"><v>${formatNumber(value)}</v></c>`
}

function toExcelSerial(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return Math.round((Date.UTC(year, month - 1, day) - EXCEL_EPOCH_UTC) / MS_PER_DAY)
}

function centsToAmount(cents) {
  return cents / 100
}

function buildRow(rowNumber, cells, { height } = {}) {
  const heightAttr = height ? ` ht="${height}" customHeight="1"` : ''
  return `<row r="${rowNumber}"${heightAttr}>${cells.join('')}</row>`
}

function buildCols(widths) {
  const cols = widths
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
    .join('')
  return `<cols>${cols}</cols>`
}

function buildStylesXml() {
  return `${XML_DECLARATION}
<styleSheet xmlns="${MAIN_NS}">
<numFmts count="3">
<numFmt numFmtId="${NUM_FMT.currency}" formatCode="R$ #,##0.00"/>
<numFmt numFmtId="${NUM_FMT.date}" formatCode="dd/mm/yyyy"/>
<numFmt numFmtId="${NUM_FMT.percent}" formatCode="0.0%"/>
</numFmts>
<fonts count="${FONTS.length}">${FONTS.join('')}</fonts>
<fills count="${FILLS.length}">${FILLS.join('')}</fills>
<borders count="${BORDERS.length}">${BORDERS.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${CELL_XFS.length}">${CELL_XFS.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="0"/>
<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`
}

function pixelsFromPoints(points) {
  return Math.round(points * 96 / 72)
}

function estimateLineCount(text, columnWidth) {
  const charsPerLine = Math.max(Math.floor((columnWidth - 2) * 1.05), 10)
  return Math.max(1, Math.ceil(String(text || '').length / charsPerLine))
}

// Deriva todas as posições a partir do conteúdo, sem linhas vazias artificiais:
// a tabela começa logo depois da área ocupada pelos gráficos.
function computeLayout(reportData) {
  const hasTransactions = reportData.transactions.length > 0
  const totalWidthPx = CHART_LAYOUT.chartWidthPx * 2 + CHART_LAYOUT.gapPx
  const columnWidths = calculateColumnWidths(reportData, hasTransactions, totalWidthPx)
  const chartWidthPx = CHART_LAYOUT.chartWidthPx
  const chartHeightPx = Math.min(
    Math.max(Math.round(chartWidthPx * CHART_LAYOUT.heightRatio), CHART_LAYOUT.minHeightPx),
    CHART_LAYOUT.maxHeightPx
  )
  const chartRowSpan = Math.ceil(chartHeightPx / DEFAULT_ROW_HEIGHT_PX)
  const transactionsSectionRow = CHART_LAYOUT.firstRow + chartRowSpan + 1
  const tableHeaderRow = transactionsSectionRow + 1
  const firstDataRow = tableHeaderRow + 1
  const chartTopPx = pixelsFromPoints(ROW_HEIGHTS_BEFORE_CHARTS.reduce((sum, height) => sum + height, 0))

  return {
    columnWidths,
    totalWidthPx,
    chartWidthPx,
    chartHeightPx,
    chartRowSpan,
    chartTopPx,
    barX: 0,
    pieX: chartWidthPx + CHART_LAYOUT.gapPx,
    transactionsSectionRow,
    tableHeaderRow,
    firstDataRow
  }
}

function buildWorksheet(reportData) {
  const transactions = reportData.transactions
  const hasTransactions = transactions.length > 0
  const hasCharts = hasTransactions
  const hasPieChart = hasTransactions && reportData.expenseGroups.length > 0
  const layout = computeLayout(reportData)
  const chartLastRow = CHART_LAYOUT.firstRow + layout.chartRowSpan - 1
  const rows = []
  const merges = []

  // Cabeçalho
  rows.push(buildRow(LAYOUT.titleRow, [xmlTextCell(`A${LAYOUT.titleRow}`, 'Monevo', STYLE.title)], { height: 30 }))
  merges.push(`A${LAYOUT.titleRow}:F${LAYOUT.titleRow}`)

  rows.push(buildRow(LAYOUT.subtitleRow, [
    xmlTextCell(`A${LAYOUT.subtitleRow}`, `Relatório Financeiro - ${reportData.periodLabel}`, STYLE.subtitle)
  ], { height: 22 }))
  merges.push(`A${LAYOUT.subtitleRow}:F${LAYOUT.subtitleRow}`)

  const countLabel = reportData.totalCount === 1 ? '1 lançamento' : `${reportData.totalCount} lançamentos`
  rows.push(buildRow(LAYOUT.metaRow, [
    xmlTextCell(`A${LAYOUT.metaRow}`, `Gerado em ${reportData.generatedAtLabel} - ${countLabel}`, STYLE.subtitle)
  ], { height: 18 }))
  merges.push(`A${LAYOUT.metaRow}:F${LAYOUT.metaRow}`)

  // Indicadores
  const indicators = [
    { row: LAYOUT.indicatorRows[0], label: 'Total de receitas', cents: reportData.incomeCents, style: STYLE.currencyIncome },
    { row: LAYOUT.indicatorRows[1], label: 'Total de despesas', cents: reportData.expenseCents, style: STYLE.currencyExpense },
    {
      row: LAYOUT.indicatorRows[2],
      label: 'Saldo do período',
      cents: reportData.balanceCents,
      style: reportData.balanceCents < 0 ? STYLE.currencyExpense : STYLE.currencyIncome
    }
  ]

  for (const indicator of indicators) {
    rows.push(buildRow(indicator.row, [
      xmlTextCell(`A${indicator.row}`, indicator.label, STYLE.label),
      numberCell(`E${indicator.row}`, centsToAmount(indicator.cents), indicator.style)
    ], { height: 20 }))
    merges.push(`A${indicator.row}:D${indicator.row}`)
    merges.push(`E${indicator.row}:F${indicator.row}`)
  }

  // Seção Gráficos
  rows.push(buildRow(LAYOUT.chartsSectionRow, [
    xmlTextCell(`A${LAYOUT.chartsSectionRow}`, 'Gráficos', STYLE.section)
  ], { height: 20 }))
  merges.push(`A${LAYOUT.chartsSectionRow}:F${LAYOUT.chartsSectionRow}`)

  if (!hasCharts) {
    rows.push(buildRow(CHART_LAYOUT.firstRow, [
      xmlTextCell(`A${CHART_LAYOUT.firstRow}`, EMPTY_PERIOD_MESSAGE, STYLE.message)
    ], { height: 20 }))
    merges.push(`A${CHART_LAYOUT.firstRow}:F${chartLastRow}`)
  } else if (!hasPieChart) {
    // Só receitas: o gráfico de barras ocupa a largura inteira; o resumo mostra
    // "Nenhuma despesa no período." e não há merge sobreposto na área dos gráficos.
  }

  // Seção Movimentações imediatamente abaixo da área dos gráficos.
  rows.push(buildRow(layout.transactionsSectionRow, [
    xmlTextCell(`A${layout.transactionsSectionRow}`, 'Movimentações', STYLE.section)
  ], { height: 20 }))
  merges.push(`A${layout.transactionsSectionRow}:F${layout.transactionsSectionRow}`)

  // Cabeçalho da tabela de movimentações
  const tableHeaderRow = layout.tableHeaderRow
  const tableHeaders = ['Data', 'Descrição', 'Tipo', 'Categoria', 'Valor', 'Observações']
  rows.push(buildRow(tableHeaderRow, tableHeaders.map((label, index) => (
    xmlTextCell(`${COLUMNS[index]}${tableHeaderRow}`, label, STYLE.tableHeader)
  )), { height: 20 }))

  // Dados da tabela
  if (hasTransactions) {
    transactions.forEach((transaction, index) => {
      const rowNumber = layout.firstDataRow + index
      const isIncome = transaction.type === 'income'
      const description = transaction.description || ''
      const notes = transaction.notes || ''
      const lineCount = Math.max(
        1,
        estimateLineCount(description, layout.columnWidths[1]),
        estimateLineCount(notes, layout.columnWidths[5])
      )

      rows.push(buildRow(rowNumber, [
        numberCell(`A${rowNumber}`, toExcelSerial(transaction.date), STYLE.dateCell),
        xmlTextCell(`B${rowNumber}`, description, STYLE.text),
        xmlTextCell(`C${rowNumber}`, isIncome ? 'Receita' : 'Despesa', isIncome ? STYLE.typeIncome : STYLE.typeExpense),
        xmlTextCell(`D${rowNumber}`, transaction.categoryName, STYLE.text),
        numberCell(`E${rowNumber}`, centsToAmount(transaction.amountCents), isIncome ? STYLE.valueIncome : STYLE.valueExpense),
        xmlTextCell(`F${rowNumber}`, notes, STYLE.text)
      ], { height: Math.max(18, 15 * lineCount) }))
    })
  } else {
    rows.push(buildRow(layout.firstDataRow, [
      xmlTextCell(`A${layout.firstDataRow}`, EMPTY_PERIOD_MESSAGE, STYLE.message)
    ], { height: 20 }))
    merges.push(`A${layout.firstDataRow}:F${layout.firstDataRow}`)
  }

  const dataEndRow = hasTransactions ? layout.firstDataRow + transactions.length - 1 : layout.firstDataRow
  const autoFilterEndRow = hasTransactions ? dataEndRow : tableHeaderRow

  // Resumo de despesas por categoria, logo abaixo da tabela (uma linha de respiro).
  const summarySectionRow = dataEndRow + 2
  const summaryHeaderRow = summarySectionRow + 1
  const summaryFirstDataRow = summaryHeaderRow + 1

  rows.push(buildRow(summarySectionRow, [
    xmlTextCell(`A${summarySectionRow}`, 'Resumo de despesas por categoria', STYLE.section)
  ], { height: 20 }))
  merges.push(`A${summarySectionRow}:F${summarySectionRow}`)

  rows.push(buildRow(summaryHeaderRow, [
    xmlTextCell(`A${summaryHeaderRow}`, 'Categoria', STYLE.tableHeader),
    xmlTextCell(`B${summaryHeaderRow}`, '', STYLE.tableHeader),
    xmlTextCell(`C${summaryHeaderRow}`, '', STYLE.tableHeader),
    xmlTextCell(`D${summaryHeaderRow}`, 'Quantidade', STYLE.tableHeader),
    xmlTextCell(`E${summaryHeaderRow}`, 'Total gasto', STYLE.tableHeader),
    xmlTextCell(`F${summaryHeaderRow}`, '% das despesas', STYLE.tableHeader)
  ], { height: 20 }))
  merges.push(`A${summaryHeaderRow}:C${summaryHeaderRow}`)

  let lastRow
  if (reportData.expenseGroups.length > 0) {
    reportData.expenseGroups.forEach((group, index) => {
      const rowNumber = summaryFirstDataRow + index
      // Todas as células recebem estilo com borda completa: a linha final
      // (e qualquer linha mesclada A:C) tem fechamento visual em toda a extensão.
      rows.push(buildRow(rowNumber, [
        xmlTextCell(`A${rowNumber}`, group.name, STYLE.text),
        xmlTextCell(`B${rowNumber}`, '', STYLE.text),
        xmlTextCell(`C${rowNumber}`, '', STYLE.text),
        numberCell(`D${rowNumber}`, group.count, STYLE.count),
        numberCell(`E${rowNumber}`, centsToAmount(group.totalCents), STYLE.valueExpense),
        numberCell(`F${rowNumber}`, group.share, STYLE.percent)
      ], { height: 18 }))
      merges.push(`A${rowNumber}:C${rowNumber}`)
    })
    lastRow = summaryFirstDataRow + reportData.expenseGroups.length - 1
  } else {
    rows.push(buildRow(summaryFirstDataRow, [
      xmlTextCell(`A${summaryFirstDataRow}`, NO_EXPENSE_MESSAGE, STYLE.message)
    ], { height: 20 }))
    merges.push(`A${summaryFirstDataRow}:F${summaryFirstDataRow}`)
    lastRow = summaryFirstDataRow
  }

  const drawingElement = hasCharts ? '\n<drawing r:id="rId1"/>' : ''

  const sheetXml = `${XML_DECLARATION}
<worksheet xmlns="${MAIN_NS}" xmlns:r="${DOC_REL_NS}">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:F${lastRow}"/>
<sheetViews><sheetView showGridLines="0" tabSelected="1" zoomScale="90" zoomScaleNormal="100" workbookViewId="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${buildCols(layout.columnWidths)}
<sheetData>${rows.join('')}</sheetData>
<autoFilter ref="A${tableHeaderRow}:F${autoFilterEndRow}"/>
<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>
<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${drawingElement}
</worksheet>`

  return { xml: sheetXml, lastRow, summaryFirstDataRow, layout }
}

// Distribui as colunas para somar exatamente a largura definida pelos gráficos.
// Parte de mínimos por coluna, atende a demanda do conteúdo e reparte o restante
// proporcionalmente, sem concentrar tudo em uma única coluna.
function calculateColumnWidths(reportData, hasTransactions, targetTotalPx) {
  const minPx = [70, 140, 70, 100, 90, 140]
  const maxPx = [120, 340, 120, 240, 150, 460]
  const textPx = text => Math.ceil(String(text || '').length * 6.4 + 12)
  const desired = [...minPx]
  const transactions = reportData.transactions

  if (hasTransactions) {
    for (const t of transactions) {
      desired[1] = Math.max(desired[1], textPx(t.description))
      desired[2] = Math.max(desired[2], textPx('Despesa'))
      desired[3] = Math.max(desired[3], textPx(t.categoryName))
      desired[4] = Math.max(desired[4], textPx('R$ 999.999,99'))
      desired[5] = Math.max(desired[5], textPx(t.notes))
    }
    for (const g of reportData.expenseGroups) {
      desired[3] = Math.max(desired[3], textPx(g.name))
    }
  }

  for (let i = 0; i < desired.length; i++) {
    desired[i] = Math.min(Math.max(desired[i], minPx[i]), maxPx[i])
  }

  let widths = [...desired]
  let total = widths.reduce((sum, width) => sum + width, 0)

  if (total < targetTotalPx) {
    const extra = targetTotalPx - total
    const demand = widths.map((width, i) => Math.max(maxPx[i] - width, 0))
    const demandSum = demand.reduce((sum, value) => sum + value, 0)
    if (demandSum > 0) {
      widths = widths.map((width, i) => width + (extra * demand[i]) / demandSum)
    }
  } else if (total > targetTotalPx) {
    const excess = total - targetTotalPx
    const reducible = widths.map((width, i) => Math.max(width - minPx[i], 0))
    const reducibleSum = reducible.reduce((sum, value) => sum + value, 0)
    if (reducibleSum > 0) {
      widths = widths.map((width, i) => width - Math.min((excess * reducible[i]) / reducibleSum, reducible[i]))
    }
  }

  // Maior resto: o orçamento inteiro de pixels é distribuído sem sobrecarregar a última coluna.
  const floorPx = widths.map(value => Math.floor(value))
  let remainder = targetTotalPx - floorPx.reduce((sum, value) => sum + value, 0)
  const byFraction = widths
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction)
  for (const { index } of byFraction) {
    if (remainder <= 0) break
    floorPx[index] += 1
    remainder -= 1
  }

  // Converte pixels de volta para a unidade de largura de coluna do Excel.
  // Inverso da fórmula do Excel (trunc(7*w + 0.4921875) + 5), usando o ponto médio do intervalo.
  return floorPx.map(value => (value - 4.9921875) / 7)
}

function sheetCellRef(range) {
  return `'${escapeXml(EXPORT_SHEET_NAME)}'!${range}`
}

function solidFillXml(color) {
  return `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`
}

function dataPointXml(index, color) {
  return `<c:dPt><c:idx val="${index}"/><c:spPr>${solidFillXml(color)}</c:spPr></c:dPt>`
}

function chartTextPropertiesXml(sizePt, { bold = false, color = '24292F' } = {}) {
  return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${Math.round(sizePt * 100)}"${bold ? ' b="1"' : ''}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>`
}

function chartTitleXml(title) {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="pt-BR" sz="1200" b="1"><a:solidFill><a:srgbClr val="24292F"/></a:solidFill></a:rPr><a:t>${escapeXml(title)}</a:t></a:r></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>`
}

function strCacheXml(values) {
  const points = values.map((value, index) => `<c:pt idx="${index}"><c:v>${escapeXml(value)}</c:v></c:pt>`).join('')
  return `<c:strCache><c:ptCount val="${values.length}"/>${points}</c:strCache>`
}

function numCacheXml(values, formatCode) {
  const points = values.map((value, index) => `<c:pt idx="${index}"><c:v>${formatNumber(value)}</c:v></c:pt>`).join('')
  return `<c:numCache><c:formatCode>${escapeXml(formatCode)}</c:formatCode><c:ptCount val="${values.length}"/>${points}</c:numCache>`
}

function chartPrintSettingsXml() {
  return `<c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings>`
}

function buildBarChartXml(reportData) {
  const categories = ['Receitas', 'Despesas']
  const values = [centsToAmount(reportData.incomeCents), centsToAmount(reportData.expenseCents)]

  // Sem nome de série/legenda: os rótulos mostram apenas o valor monetário.
  const series = `<c:ser><c:idx val="0"/><c:order val="0"/><c:spPr>${solidFillXml('1F6FEB')}</c:spPr>${dataPointXml(0, '3FB950')}${dataPointXml(1, 'F85149')}<c:dLbls><c:numFmt formatCode="R$ #,##0.00" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${chartTextPropertiesXml(10, { bold: true })}<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls><c:cat><c:strRef><c:f>${sheetCellRef('$A$5:$A$6')}</c:f>${strCacheXml(categories)}</c:strRef></c:cat><c:val><c:numRef><c:f>${sheetCellRef('$E$5:$E$6')}</c:f>${numCacheXml(values, 'R$ #,##0.00')}</c:numRef></c:val></c:ser>`

  return `${XML_DECLARATION}
<c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="${DRAWING_MAIN_NS}" xmlns:r="${DOC_REL_NS}">
<c:lang val="pt-BR"/>
<c:roundedCorners val="0"/>
<c:chart>
${chartTitleXml('Receitas x Despesas')}
<c:autoTitleDeleted val="0"/>
<c:plotArea>
<c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="0.08"/><c:y val="0.17"/><c:w val="0.84"/><c:h val="0.7"/></c:manualLayout></c:layout>
<c:barChart>
<c:barDir val="col"/>
<c:grouping val="clustered"/>
<c:varyColors val="0"/>
${series}
<c:gapWidth val="90"/>
<c:axId val="50010001"/>
<c:axId val="50010002"/>
</c:barChart>
<c:catAx>
<c:axId val="50010001"/>
<c:scaling><c:orientation val="minMax"/></c:scaling>
<c:delete val="0"/>
<c:axPos val="b"/>
<c:majorTickMark val="none"/>
<c:minorTickMark val="none"/>
<c:tickLblPos val="nextTo"/>
${chartTextPropertiesXml(9)}
<c:crossAx val="50010002"/>
<c:crosses val="autoZero"/>
<c:auto val="1"/>
<c:lblAlgn val="ctr"/>
<c:lblOffset val="100"/>
</c:catAx>
<c:valAx>
<c:axId val="50010002"/>
<c:scaling><c:orientation val="minMax"/></c:scaling>
<c:delete val="0"/>
<c:axPos val="l"/>
<c:majorGridlines/>
<c:numFmt formatCode="R$ #,##0.00" sourceLinked="0"/>
<c:majorTickMark val="none"/>
<c:minorTickMark val="none"/>
<c:tickLblPos val="nextTo"/>
${chartTextPropertiesXml(9)}
<c:crossAx val="50010001"/>
<c:crosses val="autoZero"/>
<c:crossBetween val="between"/>
</c:valAx>
</c:plotArea>
<c:plotVisOnly val="1"/>
<c:dispBlanksAs val="gap"/>
</c:chart>
${chartPrintSettingsXml()}
</c:chartSpace>`
}

function buildPieChartXml(reportData, firstSummaryRow, lastSummaryRow) {
  const groups = reportData.expenseGroups
  const categories = groups.map(group => group.name)
  const values = groups.map(group => centsToAmount(group.totalCents))
  const dataPoints = groups
    .map((group, index) => dataPointXml(index, PIE_PALETTE[index % PIE_PALETTE.length]))
    .join('')

  // Somente percentual nas fatias; nomes das categorias ficam na legenda.
  const series = `<c:ser><c:idx val="0"/><c:order val="0"/>${dataPoints}<c:dLbls>${chartTextPropertiesXml(9, { bold: true })}<c:dLblPos val="bestFit"/><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls><c:cat><c:strRef><c:f>${sheetCellRef(`$A$${firstSummaryRow}:$A$${lastSummaryRow}`)}</c:f>${strCacheXml(categories)}</c:strRef></c:cat><c:val><c:numRef><c:f>${sheetCellRef(`$E$${firstSummaryRow}:$E$${lastSummaryRow}`)}</c:f>${numCacheXml(values, 'R$ #,##0.00')}</c:numRef></c:val></c:ser>`

  return `${XML_DECLARATION}
<c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="${DRAWING_MAIN_NS}" xmlns:r="${DOC_REL_NS}">
<c:lang val="pt-BR"/>
<c:roundedCorners val="0"/>
<c:chart>
${chartTitleXml('Distribuição das despesas')}
<c:autoTitleDeleted val="0"/>
<c:plotArea>
<c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="0.05"/><c:y val="0.16"/><c:w val="0.5"/><c:h val="0.62"/></c:manualLayout></c:layout>
<c:pieChart>
<c:varyColors val="1"/>
${series}
<c:firstSliceAng val="0"/>
</c:pieChart>
</c:plotArea>
<c:legend><c:legendPos val="r"/><c:overlay val="0"/>${chartTextPropertiesXml(9)}</c:legend>
<c:plotVisOnly val="1"/>
</c:chart>
${chartPrintSettingsXml()}
</c:chartSpace>`
}

function buildAbsoluteAnchorXml({ xEmu, yEmu, widthEmu, heightEmu, objectId, name, relId }) {
  return `<xdr:absoluteAnchor>
<xdr:pos x="${xEmu}" y="${yEmu}"/>
<xdr:ext cx="${widthEmu}" cy="${heightEmu}"/>
<xdr:graphicFrame macro="">
<xdr:nvGraphicFramePr><xdr:cNvPr id="${objectId}" name="${escapeXml(name)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
<a:graphic><a:graphicData uri="${CHART_NS}"><c:chart xmlns:c="${CHART_NS}" xmlns:r="${DOC_REL_NS}" r:id="${relId}"/></a:graphicData></a:graphic>
</xdr:graphicFrame>
<xdr:clientData/>
</xdr:absoluteAnchor>`
}

function buildDrawingXml(hasPie, layout) {
  const heightEmu = layout.chartHeightPx * EMU_PER_PIXEL
  const topEmu = layout.chartTopPx * EMU_PER_PIXEL
  // Sem pizza (mês só com receitas), a barra ocupa a largura inteira da planilha.
  const barWidthEmu = (hasPie ? layout.chartWidthPx : layout.totalWidthPx) * EMU_PER_PIXEL

  const anchors = [buildAbsoluteAnchorXml({
    xEmu: layout.barX * EMU_PER_PIXEL,
    yEmu: topEmu,
    widthEmu: barWidthEmu,
    heightEmu,
    objectId: 2,
    name: 'Receitas x Despesas',
    relId: 'rId1'
  })]

  if (hasPie) {
    anchors.push(buildAbsoluteAnchorXml({
      xEmu: layout.pieX * EMU_PER_PIXEL,
      yEmu: topEmu,
      widthEmu: layout.chartWidthPx * EMU_PER_PIXEL,
      heightEmu,
      objectId: 3,
      name: 'Distribuição das despesas',
      relId: 'rId2'
    }))
  }

  return `${XML_DECLARATION}
<xdr:wsDr xmlns:xdr="${DRAWING_NS}" xmlns:a="${DRAWING_MAIN_NS}">
${anchors.join('\n')}
</xdr:wsDr>`
}

function buildDrawingRelsXml(hasPie) {
  const rels = [`<Relationship Id="rId1" Type="${DOC_REL_NS}/chart" Target="../charts/chart1.xml"/>`]
  if (hasPie) rels.push(`<Relationship Id="rId2" Type="${DOC_REL_NS}/chart" Target="../charts/chart2.xml"/>`)
  return `${XML_DECLARATION}
<Relationships xmlns="${PACKAGE_REL_NS}">
${rels.join('\n')}
</Relationships>`
}

function buildSheetRelsXml() {
  return `${XML_DECLARATION}
<Relationships xmlns="${PACKAGE_REL_NS}">
<Relationship Id="rId1" Type="${DOC_REL_NS}/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`
}

function buildWorkbookXml(lastRow) {
  const printArea = `'${escapeXml(EXPORT_SHEET_NAME)}'!$A$1:$F$` + lastRow
  return `${XML_DECLARATION}
<workbook xmlns="${MAIN_NS}" xmlns:r="${DOC_REL_NS}">
<workbookPr/>
<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="16384" windowHeight="8192"/></bookViews>
<sheets><sheet name="${escapeXml(EXPORT_SHEET_NAME)}" sheetId="1" r:id="rId1"/></sheets>
<definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">${printArea}</definedName></definedNames>
<calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`
}

function buildWorkbookRelsXml() {
  return `${XML_DECLARATION}
<Relationships xmlns="${PACKAGE_REL_NS}">
<Relationship Id="rId1" Type="${DOC_REL_NS}/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="${DOC_REL_NS}/styles" Target="styles.xml"/>
</Relationships>`
}

function buildRootRelsXml() {
  return `${XML_DECLARATION}
<Relationships xmlns="${PACKAGE_REL_NS}">
<Relationship Id="rId1" Type="${DOC_REL_NS}/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="${PACKAGE_REL_NS}/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="${DOC_REL_NS}/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
}

function buildContentTypesXml({ hasDrawing = false, hasPie = false } = {}) {
  const chartOverrides = []
  if (hasDrawing) {
    chartOverrides.push('<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>')
    chartOverrides.push('<Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>')
    if (hasPie) {
      chartOverrides.push('<Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>')
    }
  }
  return `${XML_DECLARATION}
<Types xmlns="${CONTENT_TYPES_NS}">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
${chartOverrides.join('\n')}${chartOverrides.length > 0 ? '\n' : ''}</Types>`
}

function buildCoreXml(reportData) {
  const timestamp = new Date().toISOString()
  return `${XML_DECLARATION}
<cp:coreProperties xmlns:cp="${CORE_NS}" xmlns:dc="${DC_NS}" xmlns:dcterms="${DCTERMS_NS}" xmlns:dcmitype="${DCMITYPE_NS}" xmlns:xsi="${XSI_NS}">
<dc:title>${escapeXml(`Relatório Financeiro - ${reportData.periodLabel}`)}</dc:title>
<dc:creator>Monevo</dc:creator>
<cp:lastModifiedBy>Monevo</cp:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:modified>
</cp:coreProperties>`
}

function buildAppXml() {
  return `${XML_DECLARATION}
<Properties xmlns="${EXT_PROPS_NS}">
<Application>Monevo</Application>
<DocSecurity>0</DocSecurity>
<ScaleCrop>false</ScaleCrop>
<Company>Monevo</Company>
<LinksUpToDate>false</LinksUpToDate>
<SharedDoc>false</SharedDoc>
<HyperlinksChanged>false</HyperlinksChanged>
<AppVersion>16.0300</AppVersion>
</Properties>`
}

export function buildFinancialWorkbook(reportData) {
  const { xml: worksheetXml, lastRow, summaryFirstDataRow, layout } = buildWorksheet(reportData)
  const hasCharts = reportData.transactions.length > 0
  const hasPieChart = hasCharts && reportData.expenseGroups.length > 0

  // [Content_Types].xml deve ser a primeira entrada do zip.
  const files = {
    '[Content_Types].xml': strToU8(buildContentTypesXml({ hasDrawing: hasCharts, hasPie: hasPieChart })),
    '_rels/.rels': strToU8(buildRootRelsXml()),
    'docProps/core.xml': strToU8(buildCoreXml(reportData)),
    'docProps/app.xml': strToU8(buildAppXml()),
    'xl/workbook.xml': strToU8(buildWorkbookXml(lastRow)),
    'xl/_rels/workbook.xml.rels': strToU8(buildWorkbookRelsXml()),
    'xl/styles.xml': strToU8(buildStylesXml()),
    'xl/worksheets/sheet1.xml': strToU8(worksheetXml)
  }

  if (hasCharts) {
    files['xl/worksheets/_rels/sheet1.xml.rels'] = strToU8(buildSheetRelsXml())
    files['xl/drawings/drawing1.xml'] = strToU8(buildDrawingXml(hasPieChart, layout))
    files['xl/drawings/_rels/drawing1.xml.rels'] = strToU8(buildDrawingRelsXml(hasPieChart))
    files['xl/charts/chart1.xml'] = strToU8(buildBarChartXml(reportData))
    if (hasPieChart) {
      files['xl/charts/chart2.xml'] = strToU8(buildPieChartXml(reportData, summaryFirstDataRow, lastRow))
    }
  }

  return zipSync(files, { level: 6 })
}

const XLSX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const REVOKE_OBJECT_URL_DELAY_MS = 100

function ensureBrowserDownloadSupport() {
  const hasDocument = typeof document !== 'undefined'
    && Boolean(document.body)
    && typeof document.createElement === 'function'
  const hasBlob = typeof Blob !== 'undefined'
  const hasObjectUrlApi = typeof URL !== 'undefined'
    && typeof URL.createObjectURL === 'function'
    && typeof URL.revokeObjectURL === 'function'

  if (!hasDocument || !hasBlob || !hasObjectUrlApi) {
    throw new Error('Exportação disponível apenas no navegador.')
  }
}

/**
 * Gera o relatório financeiro em Excel e dispara o download no navegador.
 * Não altera filtros nem dados da página; o arquivo sempre recebe os valores reais.
 * @param {object} params
 * @param {string} params.monthYear - Período no formato YYYY-MM.
 * @param {Array} params.transactions - Lista completa de movimentações.
 * @param {Array} params.categories - Lista completa de categorias.
 * @returns {{ fileName: string, count: number, incomeCents: number, expenseCents: number, balanceCents: number }}
 */
export function exportFinancialExcel({ monthYear, transactions, categories }) {
  const reportData = buildFinancialReportData(monthYear, transactions, categories)
  ensureBrowserDownloadSupport()

  const workbookBytes = buildFinancialWorkbook(reportData)
  const blob = new Blob([workbookBytes], { type: XLSX_MIME_TYPE })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = reportData.fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)

  try {
    link.click()
  } finally {
    link.remove()
    // Aguarda o navegador iniciar o download antes de liberar a URL temporária.
    globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), REVOKE_OBJECT_URL_DELAY_MS)
  }

  return {
    fileName: reportData.fileName,
    count: reportData.totalCount,
    incomeCents: reportData.incomeCents,
    expenseCents: reportData.expenseCents,
    balanceCents: reportData.balanceCents
  }
}