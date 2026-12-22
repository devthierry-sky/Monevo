import { useState, useMemo, useCallback } from 'react'
import { FileSpreadsheet, FileText, Search, X, Filter, SlidersHorizontal } from 'lucide-react'
import { dataService } from '../services/dataService'
import { applyTransactionFilters, createDefaultFilters, getAvailableCategories, calculateTransactionSummary, getAvailablePeriods, hasActiveFilters, resetFilters, TRANSACTION_TYPES, SORT_OPTIONS } from '../services/transactionFilters'
import { formatCurrency, formatDate, formatMonthYear, getCurrentMonthYear } from '../utils/formatters'
import {
  Button,
  Card,
  TypeBadge,
  Badge,
  useFeedback,
  LoadingState,
  ErrorState
} from '../components/common'
import { TransactionFormModal } from '../components/transactions/TransactionFormModal'
import { ExcelExportModal } from '../components/transactions/ExcelExportModal'
import { useValueVisibility, maskValue } from '../context/ValueVisibilityContext'
import { useAsyncData } from '../hooks/useAsyncData'
import '../App.css'

const EMPTY_DATA = { transactions: [], categories: [] }

function Transactions({ onNavigate }) {
  const { confirm, notify } = useFeedback()
  const { hideValues } = useValueVisibility()
  const { data, loading, error, reload } = useAsyncData(async ({ signal }) => {
    const [transactions, categories] = await Promise.all([
      dataService.transactions.getAll({ signal }),
      dataService.categories.getAll({ signal })
    ])
    return { transactions, categories }
  }, [])
  const transactions = data?.transactions ?? EMPTY_DATA.transactions
  const categories = data?.categories ?? EMPTY_DATA.categories
  const [filters, setFilters] = useState(() => createDefaultFilters())
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState(null)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)

  const loadData = reload

  // Centralized filter logic
  const filteredTransactions = useMemo(() => {
    return applyTransactionFilters(transactions, filters, categories)
  }, [transactions, filters, categories])

  const availableCategories = useMemo(() => {
    return getAvailableCategories(categories, filters.type)
  }, [categories, filters.type])

  const summary = useMemo(() => {
    const monthTransactions = transactions.filter(t => t.date.startsWith(filters.monthYear))
    return calculateTransactionSummary(monthTransactions)
  }, [transactions, filters.monthYear])

  const availablePeriods = useMemo(() => {
    const periods = new Set(getAvailablePeriods(transactions))
    // O mês corrente (padrão do filtro) e o mês selecionado precisam existir
    // no seletor mesmo sem movimentações.
    periods.add(getCurrentMonthYear())
    if (filters.monthYear) periods.add(filters.monthYear)
    return [...periods].sort((a, b) => b.localeCompare(a))
  }, [transactions, filters.monthYear])

  const activeFiltersCount = useMemo(() => {
    return hasActiveFilters(filters)
  }, [filters])

  const updateFilter = useCallback((key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }, [])

  const handleClearSearch = useCallback(() => {
    setFilters(prev => ({ ...prev, search: '' }))
  }, [])

  const handleClearAllFilters = useCallback(() => {
    setFilters(prev => resetFilters(prev))
  }, [])

  const handleSort = useCallback((field) => {
    setFilters(prev => {
      if (prev.sortBy === field) {
        return { ...prev, sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc' }
      }
      return { ...prev, sortBy: field, sortOrder: 'desc' }
    })
  }, [])

  const getSortIcon = useCallback((field) => {
    if (filters.sortBy !== field) return '⇅'
    return filters.sortOrder === 'asc' ? '↑' : '↓'
  }, [filters.sortBy, filters.sortOrder])

  const getCategory = (categoryId) => {
    return categories.find(c => c.id === categoryId)
  }

  const handleOpenModal = (transaction = null) => {
    setEditingTransaction(transaction)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingTransaction(null)
  }

  const handleDelete = async (transaction) => {
    const isRecurringExpense = Boolean(transaction.recurringBillId)
    const confirmed = await confirm(
      isRecurringExpense
        ? {
            title: 'Excluir despesa de conta recorrente?',
            message: 'Esta despesa foi gerada pelo pagamento de uma conta recorrente e será removida.',
            warning: 'A ocorrência voltará a ser marcada como pendente em Contas recorrentes.',
            confirmText: 'Excluir movimentação',
            variant: 'danger'
          }
        : {
            title: 'Excluir movimentação?',
            message: 'Esta movimentação será removida permanentemente do seu histórico.',
            warning: 'Os indicadores e relatórios do período serão recalculados.',
            confirmText: 'Excluir movimentação',
            variant: 'danger'
          }
    )

    if (confirmed) {
      try {
        await dataService.transactions.delete(transaction.id)
        loadData()
      } catch (deleteError) {
        notify(deleteError?.message || 'Não foi possível excluir a movimentação.', { tone: 'error' })
      }
    }
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Movimentações</h1>
          <p className="page-header-subtitle">Gerencie suas receitas, despesas e investimentos</p>
        </div>
        <div className="page-header-actions">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor="transaction-month" className="filter-label">Período</label>
            <select
              id="transaction-month"
              value={filters.monthYear}
              onChange={(e) => updateFilter('monthYear', e.target.value)}
              className="form-select"
              style={{ width: 'auto', minWidth: '180px' }}
            >
              {availablePeriods.map(period => (
                <option key={period} value={period}>
                  {formatMonthYear(period)}
                </option>
              ))}
            </select>
          </div>
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Nova movimentação
          </Button>
        </div>
      </header>

      {error && <ErrorState message={error.message} onRetry={reload} />}

      {data && (
        <div className="summary-grid">
          <Card className="summary-card income">
            <p className="summary-card-label">Total de receitas</p>
            <p className="summary-card-value">{maskValue(formatCurrency(summary.income), hideValues)}</p>
          </Card>
          <Card className="summary-card expense">
            <p className="summary-card-label">Total de despesas</p>
            <p className="summary-card-value">{maskValue(formatCurrency(summary.expense), hideValues)}</p>
          </Card>
          <Card className="summary-card investment">
            <p className="summary-card-label">Total investido</p>
            <p className="summary-card-value">{maskValue(formatCurrency(summary.investment), hideValues)}</p>
          </Card>
        </div>
      )}

      <Card className="filters-bar">
        <div className="filters-row">
          <div className="filter-group filter-group-select">
            <label className="filter-label" htmlFor="transaction-type-filter">Tipo</label>
            <select
              id="transaction-type-filter"
              value={filters.type}
              onChange={(e) => updateFilter('type', e.target.value)}
              className="form-select"
            >
              {TRANSACTION_TYPES.map(t => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group filter-group-select">
            <label className="filter-label" htmlFor="transaction-category-filter">Categoria</label>
            <select
              id="transaction-category-filter"
              value={filters.category}
              onChange={(e) => updateFilter('category', e.target.value)}
              className="form-select"
            >
              <option value="all">Todas</option>
              {availableCategories.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group filter-group-search">
            <label className="filter-label" htmlFor="transaction-search">Buscar</label>
            <div className="search-input">
              <Search
                className="search-input-icon"
                size={16}
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                id="transaction-search"
                type="search"
                placeholder="Buscar por descrição, observação ou categoria..."
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
                className="form-input"
              />
              {filters.search && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={handleClearSearch}
                  aria-label="Limpar busca"
                >
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="filter-group filter-group-select" style={{ minWidth: '140px' }}>
            <label className="filter-label" htmlFor="transaction-sort">Ordenar</label>
            <select
              id="transaction-sort"
              value={`${filters.sortBy},${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(',')
                updateFilter('sortBy', sortBy)
                updateFilter('sortOrder', sortOrder)
              }}
              className="form-select"
            >
              {SORT_OPTIONS.map(opt => (
                <option key={`${opt.value},asc`} value={`${opt.value},asc`}>
                  {opt.label} ↑
                </option>
              ))}
              {SORT_OPTIONS.map(opt => (
                <option key={`${opt.value},desc`} value={`${opt.value},desc`}>
                  {opt.label} ↓
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            aria-expanded={showAdvancedFilters}
          >
            <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
            Avançados
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsExportModalOpen(true)}
            aria-haspopup="dialog"
          >
            <FileSpreadsheet size={16} strokeWidth={2} aria-hidden="true" />
            Exportar Excel
          </Button>
        </div>

        {showAdvancedFilters && (
          <div className="filters-row" style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--color-border-primary)' }}>
            <div className="filter-group filter-group-select" style={{ minWidth: '160px' }}>
              <label className="filter-label" htmlFor="transaction-value-min">Valor mínimo</label>
              <input
                id="transaction-value-min"
                type="number"
                step="0.01"
                min="0"
                placeholder="Ex: 0"
                value={filters.valueRange?.min ?? ''}
                onChange={(e) => updateFilter('valueRange', { ...filters.valueRange, min: e.target.value })}
                className="form-input"
              />
            </div>
            <div className="filter-group filter-group-select" style={{ minWidth: '160px' }}>
              <label className="filter-label" htmlFor="transaction-value-max">Valor máximo</label>
              <input
                id="transaction-value-max"
                type="number"
                step="0.01"
                min="0"
                placeholder="Ex: 10000"
                value={filters.valueRange?.max ?? ''}
                onChange={(e) => updateFilter('valueRange', { ...filters.valueRange, max: e.target.value })}
                className="form-input"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Button variant="ghost" size="sm" onClick={handleClearAllFilters}>
                <Filter size={14} strokeWidth={2} aria-hidden="true" />
                Limpar filtros
              </Button>
            </div>
          </div>
        )}

        {activeFiltersCount && (
          <div className="active-filters-badge" style={{ marginTop: '8px' }}>
            <Badge variant="info" size="sm">
              <Filter size={12} strokeWidth={2} aria-hidden="true" />
              {typeof activeFiltersCount === 'number' ? activeFiltersCount : 'ativos'} filtro{typeof activeFiltersCount === 'number' && activeFiltersCount > 1 ? 's' : ''} ativo{typeof activeFiltersCount === 'number' && activeFiltersCount > 1 ? 's' : ''}
              <button
                type="button"
                className="badge-clear"
                onClick={handleClearAllFilters}
                aria-label="Limpar todos os filtros"
              >
                <X size={10} strokeWidth={2} aria-hidden="true" />
              </button>
            </Badge>
          </div>
        )}
      </Card>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Histórico de movimentações ({filteredTransactions.length})</h2>
        </div>

        {loading && !data ? (
          <LoadingState />
        ) : filteredTransactions.length === 0 ? (
          <Card className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <FileText size={28} strokeWidth={1.5} />
            </div>
            {transactions.length === 0 && categories.length === 0 ? (
              <>
                <h3 className="empty-state-title">Comece criando sua primeira categoria</h3>
                <p className="empty-state-description">
                  As categorias organizam suas receitas e despesas. Crie a primeira para registrar movimentações.
                </p>
                <Button variant="primary" onClick={() => onNavigate?.('categories')}>
                  Criar categoria
                </Button>
              </>
            ) : (
              <>
                <h3 className="empty-state-title">Nenhuma movimentação encontrada</h3>
                <p className="empty-state-description">
                  {transactions.length === 0
                    ? 'Comece adicionando sua primeira movimentação.'
                    : 'Tente ajustar os filtros ou o período selecionado.'}
                </p>
                <Button variant="primary" onClick={() => handleOpenModal()}>
                  Adicionar movimentação
                </Button>
              </>
            )}
          </Card>
        ) : (
          <div className="table-container">
            <table className="table" role="table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('date')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                    Data {getSortIcon('date')}
                  </th>
                  <th onClick={() => handleSort('description')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                    Descrição {getSortIcon('description')}
                  </th>
                  <th>Categoria</th>
                  <th>Tipo</th>
                  <th onClick={() => handleSort('amount')} style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'right' }}>
                    Valor {getSortIcon('amount')}
                  </th>
                  <th style={{ width: '100px' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((transaction) => {
                  const category = transaction.categoryId ? getCategory(transaction.categoryId) : null
                  return (
                    <tr key={transaction.id}>
                      <td>{formatDate(transaction.date)}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontWeight: 500 }}>{transaction.description}</span>
                          {transaction.notes && (
                            <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>
                              {transaction.notes}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        {category ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: category.color
                            }}></span>
                            {category.name}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-tertiary)', fontSize: '13px' }}>Sem categoria</span>
                        )}
                      </td>
                      <td>
                        <TypeBadge type={transaction.type} />
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '15px' }}>
                        <span className={`transaction-value-${transaction.type}`}>
                          {transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '-' : ''}
                          {maskValue(formatCurrency(transaction.amount), hideValues)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenModal(transaction)}
                            aria-label={`Editar movimentação ${transaction.description}`}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(transaction)}
                            aria-label={`Excluir movimentação ${transaction.description}`}
                          >
                            Excluir
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TransactionFormModal
        key={`${isModalOpen ? 'open' : 'closed'}-${editingTransaction?.id || 'new'}`}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        transaction={editingTransaction}
        onSaved={loadData}
      />

      <ExcelExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        initialMonthYear={filters.monthYear}
        transactions={transactions}
        categories={categories}
      />
    </div>
  )
}

export default Transactions