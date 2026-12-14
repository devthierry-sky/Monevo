import { useState, useEffect, useMemo } from 'react'
import { FileText, Search } from 'lucide-react'
import { dataService } from '../services/dataService'
import { formatCurrency, formatDate, getCurrentMonthYear, formatMonthYear } from '../utils/formatters'
import {
  Button,
  Input,
  Textarea,
  Select,
  Modal,
  Card,
  TypeBadge
} from '../components/common'
import '../App.css'

function getTodayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function Transactions() {
  const [transactions, setTransactions] = useState([])
  const [categories, setCategories] = useState([])
  const [monthYear, setMonthYear] = useState(getCurrentMonthYear())
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortOrder, setSortOrder] = useState('desc')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState(null)
  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    type: 'expense',
    categoryId: '',
    date: getTodayString(),
    notes: ''
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    setTransactions(dataService.transactions.getAll())
    setCategories(dataService.categories.getAll())
  }

  const filteredTransactions = useMemo(() => {
    let result = transactions.filter(t => t.date.startsWith(monthYear))

    if (typeFilter !== 'all') {
      result = result.filter(t => t.type === typeFilter)
    }

    if (categoryFilter !== 'all') {
      result = result.filter(t => t.categoryId === categoryFilter)
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      result = result.filter(t =>
        t.description.toLowerCase().includes(query) ||
        t.notes?.toLowerCase().includes(query)
      )
    }

    result.sort((a, b) => {
      let aVal = a[sortBy]
      let bVal = b[sortBy]

      if (sortBy === 'date') {
        aVal = new Date(aVal).getTime()
        bVal = new Date(bVal).getTime()
      } else if (sortBy === 'amount') {
        aVal = Number(aVal)
        bVal = Number(bVal)
      } else {
        aVal = String(aVal).toLowerCase()
        bVal = String(bVal).toLowerCase()
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1
      }
      return aVal < bVal ? 1 : -1
    })

    return result
  }, [transactions, monthYear, typeFilter, categoryFilter, searchQuery, sortBy, sortOrder])

  const availableCategories = useMemo(() => {
    if (typeFilter === 'all') return categories
    return categories.filter(c => c.type === typeFilter)
  }, [typeFilter, categories])

  const totalIncome = transactions
    .filter(t => t.type === 'income' && t.date.startsWith(monthYear))
    .reduce((sum, t) => sum + t.amount, 0)

  const totalExpense = transactions
    .filter(t => t.type === 'expense' && t.date.startsWith(monthYear))
    .reduce((sum, t) => sum + t.amount, 0)

  const totalInvestment = transactions
    .filter(t => t.type === 'investment' && t.date.startsWith(monthYear))
    .reduce((sum, t) => sum + t.amount, 0)

  const getCategory = (categoryId) => {
    return categories.find(c => c.id === categoryId)
  }

  const handleOpenModal = (transaction = null) => {
    if (transaction) {
      setEditingTransaction(transaction)
      setFormData({
        description: transaction.description,
        amount: String(transaction.amount),
        type: transaction.type,
        categoryId: transaction.categoryId || '',
        date: transaction.date,
        notes: transaction.notes || ''
      })
    } else {
      setEditingTransaction(null)
      setFormData({
        description: '',
        amount: '',
        type: 'expense',
        categoryId: '',
        date: getTodayString(),
        notes: ''
      })
    }
    setErrors({})
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingTransaction(null)
    setFormData({
      description: '',
      amount: '',
      type: 'expense',
      categoryId: '',
      date: getTodayString(),
      notes: ''
    })
    setErrors({})
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.description.trim()) newErrors.description = 'Informe a descrição'
    if (!formData.amount || Number(formData.amount) <= 0) newErrors.amount = 'Informe um valor válido'
    if (!formData.type) newErrors.type = 'Selecione o tipo'
    if (!formData.categoryId) newErrors.categoryId = 'Selecione uma categoria'
    if (!formData.date) newErrors.date = 'Informe a data'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validateForm()) return

    const transactionData = {
      description: formData.description.trim(),
      amount: Number(formData.amount),
      type: formData.type,
      categoryId: formData.categoryId,
      date: formData.date,
      notes: formData.notes.trim()
    }

    if (editingTransaction) {
      dataService.transactions.update(editingTransaction.id, transactionData)
    } else {
      dataService.transactions.create(transactionData)
    }

    loadData()
    handleCloseModal()
  }

  const handleDelete = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta movimentação?')) {
      dataService.transactions.delete(id)
      loadData()
    }
  }

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('desc')
    }
  }

  const getSortIcon = (field) => {
    if (sortBy !== field) return '⇅'
    return sortOrder === 'asc' ? '↑' : '↓'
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
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="form-select"
              style={{ width: 'auto', minWidth: '180px' }}
            >
              {Array.from({ length: 24 }, (_, i) => {
                const date = new Date()
                date.setMonth(date.getMonth() - i)
                const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
                return (
                  <option key={value} value={value}>
                    {formatMonthYear(value)}
                  </option>
                )
              })}
            </select>
          </div>
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Nova movimentação
          </Button>
        </div>
      </header>

      <div className="summary-grid">
        <Card className="summary-card income">
          <p className="summary-card-label">Total de receitas</p>
          <p className="summary-card-value">{formatCurrency(totalIncome)}</p>
        </Card>
        <Card className="summary-card expense">
          <p className="summary-card-label">Total de despesas</p>
          <p className="summary-card-value">{formatCurrency(totalExpense)}</p>
        </Card>
        <Card className="summary-card investment">
          <p className="summary-card-label">Total investido</p>
          <p className="summary-card-value">{formatCurrency(totalInvestment)}</p>
        </Card>
      </div>

      <Card className="filters-bar">
        <div className="filters-row">
          <div className="filter-group filter-group-select">
            <label className="filter-label" htmlFor="transaction-type-filter">Tipo</label>
            <select
              id="transaction-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="form-select"
            >
              <option value="all">Todos</option>
              <option value="income">Receitas</option>
              <option value="expense">Despesas</option>
              <option value="investment">Investimentos</option>
            </select>
          </div>

          <div className="filter-group filter-group-select">
            <label className="filter-label" htmlFor="transaction-category-filter">Categoria</label>
            <select
              id="transaction-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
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
                placeholder="Buscar por descrição ou observação..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="form-input"
              />
            </div>
          </div>
        </div>
      </Card>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Histórico de movimentações ({filteredTransactions.length})</h2>
        </div>

        {filteredTransactions.length === 0 ? (
          <Card className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <FileText size={28} strokeWidth={1.5} />
            </div>
            <h3 className="empty-state-title">Nenhuma movimentação encontrada</h3>
            <p className="empty-state-description">
              {transactions.length === 0
                ? 'Comece adicionando sua primeira movimentação.'
                : 'Tente ajustar os filtros ou o período selecionado.'}
            </p>
            <Button variant="primary" onClick={() => handleOpenModal()}>
              Adicionar movimentação
            </Button>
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
                          {formatCurrency(transaction.amount)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <Button variant="ghost" size="sm" onClick={() => handleOpenModal(transaction)}>
                            Editar
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(transaction.id)}>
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

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingTransaction ? 'Editar movimentação' : 'Nova movimentação'}
        size="md"
      >
        <form onSubmit={handleSubmit} noValidate>
          <Input
            name="description"
            label="Descrição"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            error={errors.description}
            placeholder="Ex: Salário, Supermercado, Investimento"
            required
          />
          <div className="form-grid-2">
            <Input
              name="amount"
              label="Valor"
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              error={errors.amount}
              placeholder="Ex: 1500.00"
              required
            />
            <Input
              name="date"
              label="Data"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              error={errors.date}
              required
            />
          </div>
          <Select
            name="type"
            label="Tipo"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value, categoryId: '' })}
            error={errors.type}
            options={[
              { value: 'income', label: 'Receita' },
              { value: 'expense', label: 'Despesa' },
              { value: 'investment', label: 'Investimento' }
            ]}
            required
          />
          <Select
            name="categoryId"
            label="Categoria"
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            error={errors.categoryId}
            options={categories
              .filter(c => c.type === formData.type)
              .map(c => ({ value: c.id, label: c.name }))}
            placeholder="Selecione uma categoria"
            required
          />
          <Textarea
            name="notes"
            label="Observações (opcional)"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Detalhes adicionais..."
            rows={3}
          />
          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              {editingTransaction ? 'Salvar alterações' : 'Salvar movimentação'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Transactions