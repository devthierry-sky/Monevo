import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownCircle,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Gift,
  Landmark,
  Percent,
  Plus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet
} from 'lucide-react'
import { dataService } from '../../services/dataService'
import { fetchMultipleQuotes, getCDIRates, identifyAssetClass, normalizeTicker, getBusinessDays, calculateCDIReturn } from '../../services/marketData'
import { formatCurrency, formatDate, getMonthShortName } from '../../utils/formatters'
import {
  Button,
  Card,
  CardContent,
  Badge,
  Input,
  Textarea,
  Select,
  Modal,
  useFeedback
} from '../../components/common'
import { useValueVisibility, maskValue } from '../../context/ValueVisibilityContext'
import {
  DonutChart,
  PortfolioEvolutionChart,
  MonthlyContributionsChart
} from '../../components/investments/InvestmentCharts'
import '../../App.css'

const PERIOD_OPTIONS = [
  { value: 6, label: '6 meses' },
  { value: 12, label: '12 meses' },
  { value: 24, label: '24 meses' },
  { value: 'all', label: 'Tudo' }
]

const ASSET_CLASSES = [
  'Renda Fixa',
  'Renda Variável',
  'Fundos',
  'Cripto',
  'Outros investimentos'
]

const ASSET_COLORS = [
  '#1f6feb',
  '#3fb950',
  '#d29922',
  '#a371f7',
  '#f85149',
  '#58a6ff',
  '#db6d28',
  '#8b949e'
]

function getTodayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function getCurrentMonthKey() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function addMonthsToKey(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function buildMonthRange(startKey, endKey) {
  const months = []
  let current = startKey
  let guard = 0

  while (current <= endKey && guard < 600) {
    months.push(current)
    current = addMonthsToKey(current, 1)
    guard += 1
  }

  return months
}

function getMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-')
  return `${getMonthShortName(Number(month))}/${year.slice(2)}`
}

function createEmptyInvestmentForm() {
  return {
    name: '',
    type: 'Renda Fixa',
    institution: '',
    amount: '',
    date: getTodayString(),
    notes: '',
    ticker: '',
    cdiPercent: '',
    quantity: '',
    currentPrice: ''
  }
}

function createEmptyContributionForm() {
  return {
    amount: '',
    date: getTodayString(),
    notes: ''
  }
}

function PeriodSelector({ value, onChange, label }) {
  return (
    <div className="period-selector" role="group" aria-label={label}>
      {PERIOD_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'active' : ''}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function SummaryCard({ icon: Icon, label, value, hint, tone = '', unavailable = false, mask = false }) {
  const { hideValues } = useValueVisibility()
  const displayValue = mask && hideValues ? maskValue(value, hideValues) : value
  return (
    <Card className={`investment-summary-card ${tone} ${unavailable ? 'is-unavailable' : ''}`.trim()}>
      <CardContent>
        <div className="investment-summary-head">
          <span className="investment-summary-icon" aria-hidden="true">
            <Icon size={18} strokeWidth={2} />
          </span>
          <span>{label}</span>
        </div>
        <p className="investment-summary-value">{displayValue}</p>
        <p className="investment-summary-hint">{hint}</p>
      </CardContent>
    </Card>
  )
}

function Investments({ onNavigate }) {
  const { notify } = useFeedback()
  const { hideValues } = useValueVisibility()
  const [dataVersion, setDataVersion] = useState(0)
  const [evolutionPeriod, setEvolutionPeriod] = useState(12)
  const [contributionsPeriod, setContributionsPeriod] = useState(12)
  const [expandedInvestmentId, setExpandedInvestmentId] = useState(null)

  const [isInvestmentModalOpen, setIsInvestmentModalOpen] = useState(false)
  const [investmentForm, setInvestmentForm] = useState(createEmptyInvestmentForm)
  const [investmentErrors, setInvestmentErrors] = useState({})

  const [contributionTarget, setContributionTarget] = useState(null)
  const [contributionForm, setContributionForm] = useState(createEmptyContributionForm)
  const [contributionErrors, setContributionErrors] = useState({})

  // Market data state
  const [marketQuotes, setMarketQuotes] = useState({})
  const [cdiRates, setCdiRates] = useState({ daily: null, annual: null, updatedAt: null })
  const [isFetchingQuotes, setIsFetchingQuotes] = useState(false)
  const [quotesError, setQuotesError] = useState(null)

  const refreshData = () => setDataVersion(version => version + 1)

  // Fetch market quotes for all investments with tickers
  const fetchMarketData = useCallback(async () => {
    setIsFetchingQuotes(true)
    setQuotesError(null)
    
    try {
      const snapshot = {
        investments: dataService.investments.getAll(),
        transactions: dataService.transactions.getAll(),
        categories: dataService.categories.getAll()
      }
      const { investments } = snapshot
      
      // Collect unique tickers from investments
      const tickers = new Set()
      investments.forEach(inv => {
        if (inv.ticker) tickers.add(normalizeTicker(inv.ticker))
        // Also check for ticker in notes or other fields
        if (inv.notes) {
          const potentialTickers = inv.notes.match(/[A-Z]{4}\d{1,2}/g)
          if (potentialTickers) potentialTickers.forEach(t => tickers.add(t))
        }
      })
      
      if (tickers.size > 0) {
        const quotes = await fetchMultipleQuotes([...tickers])
        const quotesMap = {}
        quotes.forEach(q => { quotesMap[q.ticker] = q })
        setMarketQuotes(quotesMap)
      }
      
      // Fetch CDI rates
      const cdi = await getCDIRates()
      setCdiRates(cdi)
      
    } catch (error) {
      console.error('Error fetching market data:', error)
      setQuotesError('Erro ao buscar cotações. Verifique sua conexão.')
    } finally {
      setIsFetchingQuotes(false)
    }
  }, [])

  // Fetch market data on mount and when data changes
  useEffect(() => {
    fetchMarketData()
  }, [dataVersion, fetchMarketData])

  const snapshot = useMemo(() => ({
    version: dataVersion,
    investments: dataService.investments.getAll(),
    transactions: dataService.transactions.getAll(),
    categories: dataService.categories.getAll()
  }), [dataVersion])
  const { investments, transactions: allTransactions, categories } = snapshot

  const investmentTransactions = useMemo(
    () => allTransactions.filter(transaction => transaction.type === 'investment'),
    [allTransactions]
  )
  const dividendTransactions = useMemo(
    () => allTransactions.filter(transaction => transaction.type === 'dividend'),
    [allTransactions]
  )

  const model = useMemo(() => {
    const events = []

    investments.forEach((investment) => {
      const amount = toFiniteNumber(investment.amount)
      if (amount === null || amount <= 0 || !investment.date) return

      events.push({
        id: `position-${investment.id}`,
        date: investment.date,
        amount,
        investmentId: investment.id,
        assetClass: investment.type || 'Outros investimentos',
        source: 'position'
      })
    })

    investmentTransactions.forEach((transaction) => {
      const amount = toFiniteNumber(transaction.amount)
      if (amount === null || amount <= 0 || !transaction.date) return

      const linkedInvestment = investments.find(
        investment => investment.id === transaction.investmentId
      )
      const category = categories.find(
        item => item.id === transaction.categoryId
      )

      events.push({
        id: `transaction-${transaction.id}`,
        date: transaction.date,
        amount,
        investmentId: transaction.investmentId || null,
        assetClass:
          linkedInvestment?.type ||
          category?.name ||
          'Outros investimentos',
        source: transaction.investmentId ? 'linked' : 'transaction'
      })
    })

    events.sort((a, b) => a.date.localeCompare(b.date))

    const contributionByMonth = new Map()
    events.forEach((event) => {
      const monthKey = event.date.slice(0, 7)
      contributionByMonth.set(
        monthKey,
        (contributionByMonth.get(monthKey) || 0) + event.amount
      )
    })

    const totalContributed = events.reduce((sum, event) => sum + event.amount, 0)
    const latestEventMonth = events.length > 0
      ? events[events.length - 1].date.slice(0, 7)
      : getCurrentMonthKey()
    const currentMonth = getCurrentMonthKey()
    const endMonth = latestEventMonth > currentMonth ? latestEventMonth : currentMonth
    const startMonth = events.length > 0 ? events[0].date.slice(0, 7) : currentMonth
    const months = buildMonthRange(startMonth, endMonth)

    const evolution = months.reduce((acc, monthKey) => {
      const contribution = contributionByMonth.get(monthKey) || 0
      const previousCumulative = acc.length > 0 ? acc[acc.length - 1].cumulative : 0
      acc.push({
        month: monthKey,
        label: getMonthLabel(monthKey),
        cumulative: previousCumulative + contribution,
        contribution
      })
      return acc
    }, [])

    const allocationMap = new Map()
    events.forEach((event) => {
      const assetClass = event.assetClass || 'Outros investimentos'
      allocationMap.set(
        assetClass,
        (allocationMap.get(assetClass) || 0) + event.amount
      )
    })

    const allocation = [...allocationMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], index) => ({
        label,
        value,
        color: ASSET_COLORS[index % ASSET_COLORS.length],
        percentage: totalContributed > 0 ? (value / totalContributed) * 100 : 0
      }))

    // Helper to get quote for an investment
    const getQuoteForInvestment = (investment) => {
      // Try explicit ticker first
      if (investment.ticker) {
        const normalized = normalizeTicker(investment.ticker)
        if (marketQuotes[normalized]) return marketQuotes[normalized]
      }
      // Try to identify from name/notes
      const potentialTickers = [
        ...(investment.ticker ? [normalizeTicker(investment.ticker)] : []),
        ...(investment.notes ? (investment.notes.match(/[A-Z]{4}\d{1,2}/g) || []).map(normalizeTicker) : []),
        ...(investment.name ? (investment.name.match(/[A-Z]{4}\d{1,2}/g) || []).map(normalizeTicker) : [])
      ]
      for (const t of potentialTickers) {
        if (marketQuotes[t]) return marketQuotes[t]
      }
      return null
    }

    // Helper to calculate CDI-based return for renda fixa
    const calculateRendaFixaValue = (investment, contributed) => {
      const assetClass = identifyAssetClass(investment.ticker, investment.type)
      if (assetClass !== 'Renda Fixa') return null
      
      const dailyRate = cdiRates.daily
      const cdiPercent = toFiniteNumber(investment.cdiPercent) ?? 1.0 // Default 100% CDI
      const startDate = investment.date
      if (!startDate || !dailyRate) return null
      
      const days = getBusinessDays(startDate, new Date())
      if (days <= 0) return contributed
      
      return calculateCDIReturn(contributed, dailyRate, days, cdiPercent)
    }

    const rows = investments.map((investment) => {
      const linkedContributions = investmentTransactions
        .filter(transaction => transaction.investmentId === investment.id)
        .sort((a, b) => b.date.localeCompare(a.date))
      const positionAmount = toFiniteNumber(investment.amount) || 0
      const linkedTotal = linkedContributions.reduce(
        (sum, transaction) => sum + (toFiniteNumber(transaction.amount) || 0),
        0
      )
      const contributed = positionAmount + linkedTotal
      
      // Try to get current value from multiple sources
      let currentValue = toFiniteNumber(investment.currentValue)
      let valueSource = 'manual'
      let quoteData = null
      
      // 1. Check for quantity * currentPrice (manual entry)
      if (currentValue === null) {
        const qty = toFiniteNumber(investment.quantity)
        const price = toFiniteNumber(investment.currentPrice)
        if (qty !== null && price !== null) {
          currentValue = qty * price
          valueSource = 'manual_qty_price'
        }
      }
      
      // 2. Check market quotes
      if (currentValue === null) {
        quoteData = getQuoteForInvestment(investment)
        if (quoteData && quoteData.price) {
          const qty = toFiniteNumber(investment.quantity)
          if (qty !== null && qty > 0) {
            currentValue = qty * quoteData.price
            valueSource = 'market'
          } else if (investment.type === 'Renda Fixa') {
            // For renda fixa without quantity, we can't calculate from price alone
            currentValue = null
          }
        }
      }
      
      // 3. For Renda Fixa, calculate using CDI if no other value available
      if (currentValue === null && investment.type === 'Renda Fixa') {
        currentValue = calculateRendaFixaValue(investment, contributed)
        if (currentValue !== null) {
          valueSource = 'cdi_calculated'
        }
      }
      
      const profitLoss = currentValue === null ? null : currentValue - contributed
      const returnPct = profitLoss === null || contributed <= 0
        ? null
        : (profitLoss / contributed) * 100
      const contributionDates = [
        investment.date,
        ...linkedContributions.map(transaction => transaction.date)
      ].filter(Boolean).sort()

      return {
        ...investment,
        contributed,
        currentValue,
        profitLoss,
        returnPct,
        linkedContributions,
        contributionsCount: 1 + linkedContributions.length,
        lastContributionDate: contributionDates[contributionDates.length - 1] || null,
        share: totalContributed > 0 ? (contributed / totalContributed) * 100 : 0,
        valueSource,
        quoteData,
        assetClass: identifyAssetClass(investment.ticker, investment.type)
      }
    })

    const rowsWithCurrentValue = rows.filter(row => row.currentValue !== null)
    const totalCurrentValue = rowsWithCurrentValue.length === rows.length && rows.length > 0
      ? rowsWithCurrentValue.reduce((sum, row) => sum + row.currentValue, 0)
      : (rowsWithCurrentValue.length > 0 ? rowsWithCurrentValue.reduce((sum, row) => sum + row.currentValue, 0) : null)
    const totalProfitLoss = totalCurrentValue === null
      ? null
      : totalCurrentValue - totalContributed
    const totalReturnPct = totalProfitLoss === null || totalContributed <= 0
      ? null
      : (totalProfitLoss / totalContributed) * 100

    const dividendFromInvestments = investments.reduce((sum, investment) => {
      if (!Array.isArray(investment.dividends)) return sum
      return sum + investment.dividends.reduce(
        (innerSum, dividend) => innerSum + (toFiniteNumber(dividend.amount) || 0),
        0
      )
    }, 0)
    const dividendTotal =
      dividendFromInvestments +
      dividendTransactions.reduce(
        (sum, transaction) => sum + (toFiniteNumber(transaction.amount) || 0),
        0
      )

    return {
      events,
      totalContributed,
      evolution,
      allocation,
      rows,
      totalCurrentValue,
      totalProfitLoss,
      totalReturnPct,
      dividendTotal,
      hasDividends: dividendTotal > 0,
      marketQuotes,
      cdiRates,
      // Usa a data real informada pela fonte da cotação; nunca fabrica "atualizado agora".
      lastQuotesUpdate: (() => {
        const times = Object.values(marketQuotes || {})
          .map(quote => new Date(quote?.marketTime))
          .filter(date => !Number.isNaN(date.getTime()))
        return times.length > 0
          ? new Date(Math.max(...times.map(date => date.getTime())))
          : null
      })()
    }
  }, [investments, investmentTransactions, dividendTransactions, categories, marketQuotes, cdiRates])

  const evolutionSeries = evolutionPeriod === 'all'
    ? model.evolution
    : model.evolution.slice(-evolutionPeriod)

  const contributionSeries = contributionsPeriod === 'all'
    ? model.evolution
    : model.evolution.slice(-contributionsPeriod)

  const contributionsForChart = contributionSeries.map(item => ({
    month: item.month,
    label: item.label,
    value: item.contribution
  }))

  const contributionsPeriodTotal = contributionsForChart.reduce(
    (sum, item) => sum + item.value,
    0
  )

  const contributionsPeriodLabel = contributionsPeriod === 'all'
    ? 'todo o histórico'
    : `últimos ${contributionsPeriod} meses`

  const monthsWithContributions = contributionSeries.filter(
    item => item.contribution > 0
  )
  const lastContributionMonth = monthsWithContributions[monthsWithContributions.length - 1] || null
  const previousContributionMonth = monthsWithContributions[monthsWithContributions.length - 2] || null
  const comparison = lastContributionMonth && previousContributionMonth
    ? {
        last: lastContributionMonth,
        previous: previousContributionMonth,
        difference: lastContributionMonth.contribution - previousContributionMonth.contribution,
        percentage: previousContributionMonth.contribution > 0
          ? ((lastContributionMonth.contribution - previousContributionMonth.contribution) / previousContributionMonth.contribution) * 100
          : null
      }
    : null

  const unlinkedTransactions = investmentTransactions
    .filter(transaction => !transaction.investmentId)
    .sort((a, b) => b.date.localeCompare(a.date))

  const hasData = model.events.length > 0 || investments.length > 0

  const typeColorMap = new Map(
    model.allocation.map(item => [item.label, item.color])
  )

  const openNewInvestment = () => {
    setInvestmentForm(createEmptyInvestmentForm())
    setInvestmentErrors({})
    setIsInvestmentModalOpen(true)
  }

  const closeInvestmentModal = () => {
    setIsInvestmentModalOpen(false)
    setInvestmentErrors({})
  }

  const validateInvestmentForm = () => {
    const errors = {}
    const duplicate = investments.some(
      investment =>
        investment.name.trim().toLowerCase() === investmentForm.name.trim().toLowerCase() &&
        investment.type === investmentForm.type
    )

    if (!investmentForm.name.trim()) errors.name = 'Informe o nome do investimento'
    if (duplicate) errors.name = 'Já existe um investimento com este nome e tipo'
    if (!investmentForm.type) errors.type = 'Selecione a classe do ativo'
    if (!investmentForm.amount || Number(investmentForm.amount) <= 0) {
      errors.amount = 'Informe um valor válido'
    }
    if (!investmentForm.date) errors.date = 'Informe a data do aporte inicial'

    setInvestmentErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCreateInvestment = (event) => {
    event.preventDefault()
    if (!validateInvestmentForm()) return

    dataService.investments.create({
      name: investmentForm.name.trim(),
      type: investmentForm.type,
      institution: investmentForm.institution.trim(),
      amount: Number(investmentForm.amount),
      date: investmentForm.date,
      notes: investmentForm.notes.trim(),
      ticker: investmentForm.ticker?.trim().toUpperCase() || '',
      cdiPercent: investmentForm.cdiPercent || null,
      quantity: investmentForm.quantity ? Number(investmentForm.quantity) : null,
      currentPrice: investmentForm.currentPrice ? Number(investmentForm.currentPrice) : null
    })

    notify('Investimento cadastrado. Registre aportes para acompanhar a evolução.')
    closeInvestmentModal()
    refreshData()
  }

  const openContribution = (investment) => {
    setContributionTarget(investment)
    setContributionForm(createEmptyContributionForm())
    setContributionErrors({})
  }

  const closeContribution = () => {
    setContributionTarget(null)
    setContributionErrors({})
  }

  const validateContributionForm = () => {
    const errors = {}
    if (!contributionForm.amount || Number(contributionForm.amount) <= 0) {
      errors.amount = 'Informe um valor válido'
    }
    if (!contributionForm.date) errors.date = 'Informe a data do aporte'
    setContributionErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCreateContribution = (event) => {
    event.preventDefault()
    if (!validateContributionForm() || !contributionTarget) return

    const category =
      categories.find(
        item => item.type === 'investment' && item.name === contributionTarget.type
      ) ||
      categories.find(
        item => item.type === 'investment' && item.name === 'Outros investimentos'
      ) ||
      categories.find(item => item.type === 'investment')

    if (!category) {
      notify('Crie uma categoria de investimento antes de registrar o aporte.', {
        tone: 'error'
      })
      return
    }

    dataService.transactions.create({
      description: `Aporte · ${contributionTarget.name}`,
      amount: Number(contributionForm.amount),
      type: 'investment',
      categoryId: category.id,
      date: contributionForm.date,
      notes: contributionForm.notes.trim(),
      investmentId: contributionTarget.id
    })

    notify('Aporte registrado e vinculado ao investimento.')
    closeContribution()
    refreshData()
  }

  const toggleDetails = (investmentId) => {
    setExpandedInvestmentId(current => (
      current === investmentId ? null : investmentId
    ))
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Investimentos</h1>
          <p className="page-header-subtitle">
            Acompanhe o patrimônio aportado, a evolução e a diversificação da carteira
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" onClick={() => onNavigate?.('transactions')}>
            Ver movimentações
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchMarketData}
            disabled={isFetchingQuotes}
            aria-label="Atualizar cotações de mercado"
          >
            <RefreshCw size={16} strokeWidth={2} aria-hidden="true" className={isFetchingQuotes ? 'btn-spinner' : ''} />
            {isFetchingQuotes ? 'Atualizando...' : 'Atualizar cotações'}
          </Button>
          <Button variant="primary" onClick={openNewInvestment}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            Novo investimento
          </Button>
        </div>
      </header>
      {(model.lastQuotesUpdate || (cdiRates.updatedAt && new Date(cdiRates.updatedAt).getTime())) && (
        <div className="investment-market-info" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          marginTop: '12px',
          padding: '8px 12px',
          background: 'var(--color-bg-tertiary)',
          border: '1px solid var(--color-border-primary)',
          borderRadius: 'var(--radius-lg)',
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          flexWrap: 'wrap'
        }}>
          {model.lastQuotesUpdate && (
            <span>
              <strong>Cotações:</strong> atualizado em {formatDate(model.lastQuotesUpdate.toISOString().split('T')[0])} às {model.lastQuotesUpdate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {cdiRates.updatedAt && (
            <span>
              <strong>CDI:</strong> {cdiRates.annual ? `${(cdiRates.annual * 100).toFixed(2)}% a.a.` : '—'} (atualizado em {formatDate(new Date(cdiRates.updatedAt).toISOString().split('T')[0])})
            </span>
          )}
          {quotesError && (
            <span style={{ color: 'var(--color-danger)' }}>
              {quotesError}
            </span>
          )}
        </div>
      )}

      {!hasData ? (
        <Card className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <TrendingUp size={28} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">Nenhum investimento registrado</h3>
          <p className="empty-state-description">
            Cadastre sua primeira posição para acompanhar o patrimônio aportado,
            a evolução mensal e a alocação por classe. Aportes também podem ser
            lançados em Movimentações.
          </p>
          <Button variant="primary" onClick={openNewInvestment}>
            Cadastrar primeiro investimento
          </Button>
        </Card>
      ) : (
        <>
          <section className="investment-summary-grid" aria-label="Resumo dos investimentos">
            <SummaryCard
              icon={Wallet}
              label="Patrimônio investido"
              value={formatCurrency(model.totalCurrentValue ?? model.totalContributed)}
              hint={model.totalCurrentValue === null
                ? 'Valor aportado; adicione tickers ou quantidades/preços para cotação automática.'
                : model.rows.some(r => r.valueSource === 'market') 
                  ? 'Inclui cotações de mercado (brapi.dev) e cálculos de CDI.'
                  : model.rows.some(r => r.valueSource === 'cdi_calculated')
                    ? 'Inclui evolução calculada pelo CDI para renda fixa.'
                    : 'Valor calculado a partir de quantidades/preços informados manualmente.'}
              tone="patrimony"
              mask
            />
            <SummaryCard
              icon={ArrowDownCircle}
              label="Total aportado"
              value={formatCurrency(model.totalContributed)}
              hint={`${model.events.length} registro${model.events.length !== 1 ? 's' : ''} de aporte`}
              mask
            />
            <SummaryCard
              icon={model.totalProfitLoss !== null && model.totalProfitLoss < 0 ? TrendingDown : TrendingUp}
              label="Resultado acumulado"
              value={model.totalProfitLoss === null ? 'Dados indisponíveis' : formatCurrency(model.totalProfitLoss)}
              hint={model.totalProfitLoss === null
                ? 'Requer valor atual da carteira.'
                : 'Valor atual menos total aportado.'}
              tone={model.totalProfitLoss !== null && model.totalProfitLoss < 0 ? 'negative' : 'positive'}
              unavailable={model.totalProfitLoss === null}
              mask
            />
            <SummaryCard
              icon={Percent}
              label="Rentabilidade acumulada"
              value={model.totalReturnPct === null
                ? 'Dados indisponíveis'
                : `${model.totalReturnPct >= 0 ? '+' : ''}${model.totalReturnPct.toFixed(2)}%`}
              hint={model.totalReturnPct === null
                ? 'Requer valor atual e histórico de aportes.'
                : 'Sobre o total aportado.'}
              tone={model.totalReturnPct !== null && model.totalReturnPct < 0 ? 'negative' : 'positive'}
              unavailable={model.totalReturnPct === null}
            />
            <SummaryCard
              icon={CalendarDays}
              label="Aportes no período"
              value={formatCurrency(contributionsPeriodTotal)}
              hint={`${contributionsPeriodLabel.charAt(0).toUpperCase()}${contributionsPeriodLabel.slice(1)}`}
              mask
            />
            <SummaryCard
              icon={Gift}
              label="Dividendos"
              value={model.hasDividends ? formatCurrency(model.dividendTotal) : 'Sem proventos registrados'}
              hint={model.hasDividends
                ? 'Proventos registrados na carteira.'
                : 'Nenhum dado de proventos no modelo atual.'}
              unavailable={!model.hasDividends}
              mask
            />
          </section>

          <section className="section" aria-labelledby="investment-evolution-title">
            <div className="section-header investment-section-header">
              <div>
                <h2 id="investment-evolution-title" className="section-title">
                  Evolução do patrimônio
                </h2>
                <p className="section-subtitle">
                  Aportes acumulados mês a mês. Sem valor de mercado, a linha representa
                  o total aportado.
                </p>
              </div>
              <PeriodSelector
                value={evolutionPeriod}
                onChange={setEvolutionPeriod}
                label="Período da evolução do patrimônio"
              />
            </div>
            <Card className="investment-chart-card">
              <CardContent>
                <PortfolioEvolutionChart data={evolutionSeries} />
              </CardContent>
            </Card>
          </section>

          <div className="investment-charts-grid">
            <section className="section" aria-labelledby="investment-contributions-title">
              <div className="section-header investment-section-header">
                <div>
                  <h2 id="investment-contributions-title" className="section-title">
                    Aportes mensais
                  </h2>
                  <p className="section-subtitle">
                    Total no período: {formatCurrency(contributionsPeriodTotal)} · {contributionsPeriodLabel}
                  </p>
                </div>
                <PeriodSelector
                  value={contributionsPeriod}
                  onChange={setContributionsPeriod}
                  label="Período dos aportes mensais"
                />
              </div>
              <Card className="investment-chart-card">
                <CardContent>
                  <MonthlyContributionsChart data={contributionsForChart} />

                  {comparison ? (
                    <p className={`investment-comparison ${comparison.difference >= 0 ? 'positive' : 'negative'}`}>
                      {comparison.last.label} vs {comparison.previous.label}:{' '}
                      {formatCurrency(comparison.last.contribution)} (
                      {comparison.difference >= 0 ? '+' : ''}
                      {formatCurrency(comparison.difference)}
                      {comparison.percentage !== null && (
                        <> · {comparison.percentage >= 0 ? '+' : ''}{comparison.percentage.toFixed(1)}%</>
                      )}
                      )
                    </p>
                  ) : (
                    <p className="investment-comparison">
                      {lastContributionMonth
                        ? `${lastContributionMonth.label}: ${formatCurrency(lastContributionMonth.contribution)}. Ainda não há um mês anterior com aportes para comparar.`
                        : 'Nenhum aporte registrado no período selecionado.'}
                    </p>
                  )}
                </CardContent>
              </Card>
            </section>

            <section className="section" aria-labelledby="investment-allocation-title">
              <div className="section-header investment-section-header">
                <div>
                  <h2 id="investment-allocation-title" className="section-title">
                    Alocação por classe
                  </h2>
                  <p className="section-subtitle">
                    Participação de cada classe sobre o total aportado.
                  </p>
                </div>
              </div>
              <Card className="investment-chart-card">
                <CardContent>
                  {model.allocation.length > 0 ? (
                    <DonutChart data={model.allocation} />
                  ) : (
                    <div className="investment-chart-empty">
                      Nenhum aporte para calcular a alocação.
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>
          </div>

          <section className="section" aria-labelledby="investment-list-title">
            <div className="section-header">
              <div>
                <h2 id="investment-list-title" className="section-title">
                  Meus investimentos
                </h2>
                <p className="section-subtitle">
                  {model.rows.length} posição{model.rows.length !== 1 ? 'ões' : ''} ·{' '}
                  {formatCurrency(model.totalContributed)} aportados
                </p>
              </div>
            </div>

            {model.rows.length === 0 ? (
              <Card className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <Landmark size={28} strokeWidth={1.5} />
                </div>
                <h3 className="empty-state-title">Nenhuma posição cadastrada</h3>
                <p className="empty-state-description">
                  Os aportes avulsos abaixo entram nos totais. Cadastre uma posição
                  para acompanhar valor aportado, participação e detalhes.
                </p>
                <Button variant="primary" onClick={openNewInvestment}>
                  Novo investimento
                </Button>
              </Card>
            ) : (
              <div className="investment-list">
                {model.rows.map((investment) => {
                  const isExpanded = expandedInvestmentId === investment.id
                  const typeColor = typeColorMap.get(investment.type) || ASSET_COLORS[0]

                  return (
                    <Card key={investment.id} className="investment-row-card">
                      <div className="investment-row-main">
                        <div className="investment-row-identity">
                          <span
                            className="investment-row-icon"
                            style={{
                              background: `${typeColor}20`,
                              color: typeColor
                            }}
                            aria-hidden="true"
                          >
                            <Landmark size={18} strokeWidth={2} />
                          </span>
                          <div className="investment-row-copy">
                            <h3 className="investment-row-name">{investment.name}</h3>
                            <div className="investment-row-meta">
                              <Badge variant="info">{investment.type || 'Outros investimentos'}</Badge>
                              {investment.institution && (
                                <span>{investment.institution}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="investment-row-metrics">
                          <div className="investment-metric">
                            <span className="investment-metric-label">Aportado</span>
                            <strong className="investment-metric-value">
                              {maskValue(formatCurrency(investment.contributed), hideValues)}
                            </strong>
                          </div>
                          <div className="investment-metric">
                            <span className="investment-metric-label">Participação</span>
                            <strong className="investment-metric-value">
                              {investment.share.toFixed(1)}%
                            </strong>
                            <span className="investment-share-bar" aria-hidden="true">
                              <span style={{ width: `${Math.min(investment.share, 100)}%` }} />
                            </span>
                          </div>
                          <div className="investment-metric">
                            <span className="investment-metric-label">Valor atual</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <strong className={`investment-metric-value ${investment.currentValue === null ? 'is-unavailable' : ''}`}>
                                {investment.currentValue === null
                                  ? 'Dados indisponíveis'
                                  : maskValue(formatCurrency(investment.currentValue), hideValues)}
                              </strong>
                              {investment.currentValue !== null && investment.valueSource && (
                                <Badge 
                                  variant={investment.valueSource === 'market' ? 'info' : investment.valueSource === 'cdi_calculated' ? 'success' : 'default'}
                                  size="sm"
                                >
                                  {investment.valueSource === 'market' ? 'Cotação' : investment.valueSource === 'cdi_calculated' ? 'CDI' : 'Manual'}
                                </Badge>
                              )}
                              {investment.currentValue !== null && investment.quoteData && (
                                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)' }}>
                                  {investment.quoteData.ticker}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="investment-metric">
                            <span className="investment-metric-label">Retorno</span>
                            <strong className={`investment-metric-value ${investment.returnPct === null ? 'is-unavailable' : investment.returnPct >= 0 ? 'positive' : 'negative'}`}>
                              {investment.returnPct === null
                                ? '—'
                                : `${investment.returnPct >= 0 ? '+' : ''}${investment.returnPct.toFixed(2)}%`}
                            </strong>
                          </div>
                        </div>

                        <div className="investment-row-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openContribution(investment)}
                          >
                            Registrar aporte
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleDetails(investment.id)}
                            aria-expanded={isExpanded}
                            aria-controls={`investment-details-${investment.id}`}
                          >
                            {isExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
                            {isExpanded
                              ? <ChevronUp size={15} strokeWidth={2} aria-hidden="true" />
                              : <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />}
                          </Button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div
                          id={`investment-details-${investment.id}`}
                          className="investment-row-details"
                        >
                          <div className="investment-detail-grid">
                            <div>
                              <span>Instituição</span>
                              <strong>{investment.institution || '—'}</strong>
                            </div>
                            <div>
                              <span>Primeiro aporte</span>
                              <strong>{investment.date ? formatDate(investment.date) : '—'}</strong>
                            </div>
                            <div>
                              <span>Último aporte</span>
                              <strong>
                                {investment.lastContributionDate
                                  ? formatDate(investment.lastContributionDate)
                                  : '—'}
                              </strong>
                            </div>
                            <div>
                              <span>Aportes registrados</span>
                              <strong>{investment.contributionsCount}</strong>
                            </div>
                            {investment.ticker && (
                              <div>
                                <span>Ticker</span>
                                <strong>{investment.ticker}</strong>
                              </div>
                            )}
                            {investment.assetClass && (
                              <div>
                                <span>Classe identificada</span>
                                <strong>{investment.assetClass}</strong>
                              </div>
                            )}
                            {investment.valueSource && (
                              <div>
                                <span>Fonte do valor</span>
                                <strong>
                                  {investment.valueSource === 'market' 
                                    ? `Cotação de mercado (${investment.quoteData?.ticker})`
                                    : investment.valueSource === 'cdi_calculated'
                                      ? `CDI calculado (${cdiRates.annual ? (cdiRates.annual * 100).toFixed(2) : '—'}% a.a.)`
                                      : 'Informado manualmente'}
                                </strong>
                              </div>
                            )}
                            {investment.type === 'Renda Fixa' && investment.cdiPercent && (
                              <div>
                                <span>% do CDI</span>
                                <strong>{(investment.cdiPercent * 100).toFixed(0)}%</strong>
                              </div>
                            )}
                          </div>

                          {investment.notes && (
                            <p className="investment-row-notes">{investment.notes}</p>
                          )}

                          <div className="investment-contribution-history">
                            <h4>Histórico de aportes</h4>
                            <ul>
                              <li>
                                <span>{investment.date ? formatDate(investment.date) : '—'}</span>
                                <span>Posição inicial</span>
                                <strong>{formatCurrency(toFiniteNumber(investment.amount) || 0)}</strong>
                              </li>
                              {investment.linkedContributions.map((transaction) => (
                                <li key={transaction.id}>
                                  <span>{formatDate(transaction.date)}</span>
                                  <span>{transaction.description}</span>
                                  <strong>{formatCurrency(Number(transaction.amount))}</strong>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </Card>
                  )
                })}
              </div>
            )}

            {unlinkedTransactions.length > 0 && (
              <Card className="investment-unlinked-card">
                <CardContent>
                  <div className="investment-unlinked-header">
                    <div>
                      <h3>Aportes avulsos</h3>
                      <p>
                        Movimentações de investimento sem vínculo com uma posição.
                        Elas entram nos totais e na alocação por classe.
                      </p>
                    </div>
                    <Badge variant="default">
                      {unlinkedTransactions.length} registro{unlinkedTransactions.length !== 1 ? 's' : ''}
                    </Badge>
                  </div>
                  <ul className="investment-unlinked-list">
                    {unlinkedTransactions.map((transaction) => (
                      <li key={transaction.id}>
                        <span>{formatDate(transaction.date)}</span>
                        <span>{transaction.description}</span>
                        <strong>{formatCurrency(Number(transaction.amount))}</strong>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}

      <Modal
        isOpen={isInvestmentModalOpen}
        onClose={closeInvestmentModal}
        title="Novo investimento"
        size="md"
      >
        <form onSubmit={handleCreateInvestment} noValidate>
          <Input
            name="investment-name"
            label="Nome do investimento"
            value={investmentForm.name}
            onChange={(event) => setInvestmentForm({ ...investmentForm, name: event.target.value })}
            error={investmentErrors.name}
            placeholder="Ex: Tesouro Selic 2029"
            required
          />
          <div className="form-grid-2">
            <Select
              name="investment-type"
              label="Classe do ativo"
              value={investmentForm.type}
              onChange={(event) => setInvestmentForm({ ...investmentForm, type: event.target.value })}
              error={investmentErrors.type}
              options={ASSET_CLASSES.map(assetClass => ({ value: assetClass, label: assetClass }))}
              required
            />
            <Input
              name="investment-institution"
              label="Instituição (opcional)"
              value={investmentForm.institution}
              onChange={(event) => setInvestmentForm({ ...investmentForm, institution: event.target.value })}
              placeholder="Ex: XP Investimentos"
            />
          </div>
          <div className="form-grid-2">
            <Input
              name="investment-amount"
              label="Valor do aporte inicial"
              type="number"
              step="0.01"
              min="0.01"
              value={investmentForm.amount}
              onChange={(event) => setInvestmentForm({ ...investmentForm, amount: event.target.value })}
              error={investmentErrors.amount}
              placeholder="Ex: 5000.00"
              required
            />
            <Input
              name="investment-date"
              label="Data do aporte inicial"
              type="date"
              value={investmentForm.date}
              onChange={(event) => setInvestmentForm({ ...investmentForm, date: event.target.value })}
              error={investmentErrors.date}
              required
            />
          </div>
          <div className="form-grid-2">
            <Input
              name="investment-ticker"
              label="Ticker (opcional, para cotação automática)"
              value={investmentForm.ticker}
              onChange={(event) => setInvestmentForm({ ...investmentForm, ticker: event.target.value.toUpperCase() })}
              placeholder="Ex: PETR4, XPLG11, BOVA11"
              style={{ textTransform: 'uppercase' }}
            />
            <Input
              name="investment-cdi-percent"
              label="% do CDI (para Renda Fixa)"
              type="number"
              step="1"
              min="0"
              max="200"
              value={investmentForm.cdiPercent}
              onChange={(event) => setInvestmentForm({ ...investmentForm, cdiPercent: event.target.value ? Number(event.target.value) / 100 : '' })}
              placeholder="Ex: 100 (para 100% do CDI)"
            />
          </div>
          <div className="form-grid-2">
            <Input
              name="investment-quantity"
              label="Quantidade (opcional)"
              type="number"
              step="0.0001"
              min="0"
              value={investmentForm.quantity}
              onChange={(event) => setInvestmentForm({ ...investmentForm, quantity: event.target.value })}
              placeholder="Ex: 100"
            />
            <Input
              name="investment-current-price"
              label="Preço atual (opcional)"
              type="number"
              step="0.01"
              min="0"
              value={investmentForm.currentPrice}
              onChange={(event) => setInvestmentForm({ ...investmentForm, currentPrice: event.target.value })}
              placeholder="Ex: 25.50"
            />
          </div>
          <Textarea
            name="investment-notes"
            label="Observações (opcional)"
            value={investmentForm.notes}
            onChange={(event) => setInvestmentForm({ ...investmentForm, notes: event.target.value })}
            placeholder="Detalhes adicionais..."
            rows={3}
          />
          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={closeInvestmentModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              Cadastrar investimento
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(contributionTarget)}
        onClose={closeContribution}
        title={contributionTarget ? `Registrar aporte · ${contributionTarget.name}` : 'Registrar aporte'}
        size="sm"
      >
        <form onSubmit={handleCreateContribution} noValidate>
          <p className="investment-contribution-hint">
            O aporte será registrado como uma movimentação de investimento vinculada
            a esta posição, sem criar um novo investimento.
          </p>
          <div className="form-grid-2">
            <Input
              name="contribution-amount"
              label="Valor do aporte"
              type="number"
              step="0.01"
              min="0.01"
              value={contributionForm.amount}
              onChange={(event) => setContributionForm({ ...contributionForm, amount: event.target.value })}
              error={contributionErrors.amount}
              placeholder="Ex: 500.00"
              required
            />
            <Input
              name="contribution-date"
              label="Data do aporte"
              type="date"
              value={contributionForm.date}
              onChange={(event) => setContributionForm({ ...contributionForm, date: event.target.value })}
              error={contributionErrors.date}
              required
            />
          </div>
          <Textarea
            name="contribution-notes"
            label="Observações (opcional)"
            value={contributionForm.notes}
            onChange={(event) => setContributionForm({ ...contributionForm, notes: event.target.value })}
            placeholder="Detalhes adicionais..."
            rows={3}
          />
          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={closeContribution}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              Registrar aporte
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Investments
