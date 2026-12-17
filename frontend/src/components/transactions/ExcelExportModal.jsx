import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { Button, Modal, Select, useFeedback } from '../common'
import { buildFinancialReportData, exportFinancialExcel } from '../../services/excelExport'
import { maskValue, useValueVisibility } from '../../context/ValueVisibilityContext'
import { formatCurrency, getMonthName } from '../../utils/formatters'

const MONTH_YEAR_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const TRANSACTION_DATE_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])/
const EXPORT_ERROR_MESSAGE = 'Não foi possível exportar o relatório. Tente novamente.'
const PREVIEW_ERROR_FALLBACK = 'Não foi possível gerar a prévia do relatório.'
const EMPTY_PERIOD_WARNING = 'Nenhuma receita ou despesa neste período. O arquivo será gerado com as seções vazias.'

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => {
  const monthNumber = index + 1
  return {
    value: String(monthNumber).padStart(2, '0'),
    label: getMonthName(monthNumber)
  }
})

function parseMonthYear(monthYear) {
  if (typeof monthYear !== 'string' || !MONTH_YEAR_PATTERN.test(monthYear)) return null
  const [year, month] = monthYear.split('-')
  return { year, month }
}

function getInitialPeriod(initialMonthYear) {
  const parsed = parseMonthYear(initialMonthYear)
  if (parsed) return parsed

  const now = new Date()
  return {
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1).padStart(2, '0')
  }
}

function buildYearOptions(transactions, initialMonthYear, selectedYear) {
  const currentYear = new Date().getFullYear()
  const years = new Set()

  // Ano atual -5...+5 garante opções mesmo sem transações cadastradas.
  for (let offset = -5; offset <= 5; offset += 1) {
    years.add(String(currentYear + offset))
  }

  const initial = parseMonthYear(initialMonthYear)
  if (initial) years.add(initial.year)
  if (selectedYear) years.add(selectedYear)

  for (const transaction of Array.isArray(transactions) ? transactions : []) {
    const date = typeof transaction?.date === 'string' ? transaction.date : ''
    const match = TRANSACTION_DATE_PATTERN.exec(date)
    if (match) years.add(match[1])
  }

  return Array.from(years)
    .sort((a, b) => Number(b) - Number(a))
    .map(year => ({ value: year, label: year }))
}

function ExcelExportModalContent({
  descriptionId,
  initialMonthYear,
  transactions,
  categories,
  onClose,
  monthFieldRef,
  onExportingChange
}) {
  const { notify } = useFeedback()
  const { hideValues } = useValueVisibility()
  const isExportingRef = useRef(false)

  // O conteúdo monta novamente a cada abertura, então o período parte sempre do initialMonthYear.
  const [month, setMonth] = useState(() => getInitialPeriod(initialMonthYear).month)
  const [year, setYear] = useState(() => getInitialPeriod(initialMonthYear).year)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const yearOptions = useMemo(
    () => buildYearOptions(transactions, initialMonthYear, year),
    [transactions, initialMonthYear, year]
  )

  const monthYear = `${year}-${month}`

  const preview = useMemo(() => {
    try {
      return {
        report: buildFinancialReportData(monthYear, transactions, categories),
        error: ''
      }
    } catch (error) {
      return {
        report: null,
        error: error instanceof Error && error.message ? error.message : PREVIEW_ERROR_FALLBACK
      }
    }
  }, [monthYear, transactions, categories])

  const handleExport = async (event) => {
    event?.preventDefault()
    if (isExportingRef.current) return

    isExportingRef.current = true
    setIsExporting(true)
    setExportError('')
    onExportingChange?.(true)

    try {
      // Cede um tick para que o estado de carregamento seja exibido antes da geração do arquivo.
      await new Promise(resolve => setTimeout(resolve, 0))
      const result = exportFinancialExcel({ monthYear, transactions, categories })
      notify(`Arquivo ${result.fileName} exportado com sucesso.`)
      onClose?.()
    } catch (error) {
      console.error('Erro ao exportar relatório Excel:', error)
      setExportError(EXPORT_ERROR_MESSAGE)
      notify(EXPORT_ERROR_MESSAGE, { tone: 'error' })
    } finally {
      isExportingRef.current = false
      onExportingChange?.(false)
      setIsExporting(false)
    }
  }

  const report = preview.report
  const countLabel = report
    ? (report.totalCount === 1 ? '1 lançamento no período' : `${report.totalCount} lançamentos no período`)
    : ''

  return (
    <form onSubmit={handleExport} noValidate aria-busy={isExporting}>
      <p id={descriptionId} className="excel-export-description">
        Escolha o período para gerar o relatório em Excel com todas as receitas e despesas do mês.
        Investimentos não são incluídos.
      </p>

      <div className="form-grid-2">
        <div ref={monthFieldRef}>
          <Select
            id="excel-export-month"
            name="exportMonth"
            label="Mês"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            options={MONTH_OPTIONS}
            disabled={isExporting}
          />
        </div>
        <Select
          id="excel-export-year"
          name="exportYear"
          label="Ano"
          value={year}
          onChange={(event) => setYear(event.target.value)}
          options={yearOptions}
          disabled={isExporting}
        />
      </div>

      <div className="excel-export-preview">
        {preview.error ? (
          <p className="form-error" role="alert">{preview.error}</p>
        ) : (
          <div role="status" aria-live="polite" aria-atomic="true">
            <p className="excel-export-preview-title">Prévia do arquivo</p>
            <p className="excel-export-preview-count">{countLabel}</p>
            <dl className="excel-export-preview-values">
              <div className="excel-export-preview-item">
                <dt>Receitas</dt>
                <dd className="excel-export-preview-income">
                  {maskValue(formatCurrency(report.incomeCents / 100), hideValues)}
                </dd>
              </div>
              <div className="excel-export-preview-item">
                <dt>Despesas</dt>
                <dd className="excel-export-preview-expense">
                  {maskValue(formatCurrency(report.expenseCents / 100), hideValues)}
                </dd>
              </div>
            </dl>
            {report.totalCount === 0 && (
              <p className="excel-export-preview-warning">{EMPTY_PERIOD_WARNING}</p>
            )}
          </div>
        )}
      </div>

      {exportError && (
        <p className="form-error" role="alert">{exportError}</p>
      )}

      <div className="card-footer">
        <Button
          variant="secondary"
          type="button"
          onClick={onClose}
          disabled={isExporting}
        >
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={isExporting}>
          {isExporting ? (
            <>
              <span className="btn-spinner" aria-hidden="true"></span>
              Gerando arquivo…
            </>
          ) : (
            <>
              <FileSpreadsheet size={16} strokeWidth={2} aria-hidden="true" />
              Exportar Excel
            </>
          )}
        </Button>
      </div>
    </form>
  )
}

export function ExcelExportModal({
  isOpen,
  onClose,
  initialMonthYear,
  transactions = [],
  categories = []
}) {
  const descriptionId = useId()
  const monthFieldRef = useRef(null)
  const isExportingRef = useRef(false)
  const [isExporting, setIsExporting] = useState(false)

  // Roda depois do efeito do Modal (que foca o diálogo), garantindo o foco inicial no seletor de mês.
  useEffect(() => {
    if (!isOpen) return
    monthFieldRef.current?.querySelector('select')?.focus()
  }, [isOpen, initialMonthYear])

  const handleClose = () => {
    if (isExportingRef.current) return
    onClose?.()
  }

  const handleExportingChange = (exporting) => {
    isExportingRef.current = exporting
    setIsExporting(exporting)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Exportar Excel"
      size="md"
      ariaDescribedBy={descriptionId}
      closeOnOverlayClick={!isExporting}
      className="excel-export-modal"
    >
      <ExcelExportModalContent
        key={initialMonthYear ?? 'default'}
        descriptionId={descriptionId}
        initialMonthYear={initialMonthYear}
        transactions={transactions}
        categories={categories}
        onClose={onClose}
        monthFieldRef={monthFieldRef}
        onExportingChange={handleExportingChange}
      />
    </Modal>
  )
}

export default ExcelExportModal
