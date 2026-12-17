import { useState, useEffect, useMemo } from 'react'
import { Wallet } from 'lucide-react'
import { dataService } from '../../services/dataService'
import { formatCurrency, getCurrentMonthYear, formatMonthYear } from '../../utils/formatters'
import {
  Button,
  Input,
  Select,
  Modal,
  Card,
  CardContent,
  Badge,
  useFeedback
} from '../../components/common'
import '../../App.css'

function Budgets({ onNavigate }) {
  const { confirm } = useFeedback()
  const [monthYear, setMonthYear] = useState(getCurrentMonthYear())
  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState(null)
  const [formData, setFormData] = useState({ categoryId: '', limit: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    loadData()
  }, [monthYear])

  const loadData = () => {
    setBudgets(dataService.budgets.getByMonthYear(monthYear))
    setCategories(dataService.categories.getByType('expense'))
    setTransactions(dataService.transactions.getByMonthYear(monthYear))
  }

  const budgetProgress = useMemo(() => {
    return dataService.calculations.getBudgetProgress(budgets, transactions, categories)
  }, [budgets, transactions, categories])

  const totalBudget = budgetProgress.reduce((sum, b) => sum + b.limit, 0)
  const totalSpent = budgetProgress.reduce((sum, b) => sum + b.spent, 0)
  const totalRemaining = totalBudget - totalSpent

  const handleOpenModal = (budget = null) => {
    if (budget) {
      setEditingBudget(budget)
      setFormData({ categoryId: budget.categoryId, limit: String(budget.limit) })
    } else {
      setEditingBudget(null)
      setFormData({ categoryId: '', limit: '' })
    }
    setErrors({})
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingBudget(null)
    setFormData({ categoryId: '', limit: '' })
    setErrors({})
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.categoryId) {
      newErrors.categoryId = categories.length === 0
        ? 'Crie uma categoria de despesa antes de definir um orçamento.'
        : 'Selecione uma categoria'
    }
    if (!formData.limit || Number(formData.limit) <= 0) newErrors.limit = 'Informe um valor válido'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validateForm()) return

    const budgetData = {
      monthYear,
      categoryId: formData.categoryId,
      limit: Number(formData.limit)
    }

    if (editingBudget) {
      dataService.budgets.update(editingBudget.id, budgetData)
    } else {
      dataService.budgets.create(budgetData)
    }

    loadData()
    handleCloseModal()
  }

  const handleDelete = async (id) => {
    const confirmed = await confirm({
      title: 'Excluir orçamento?',
      message: 'O limite definido para esta categoria neste período será removido.',
      warning: 'As movimentações da categoria não serão afetadas.',
      confirmText: 'Excluir orçamento',
      variant: 'danger'
    })

    if (confirmed) {
      dataService.budgets.delete(id)
      loadData()
    }
  }

  const getCategory = (categoryId) => {
    return categories.find(c => c.id === categoryId)
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Orçamentos</h1>
          <p className="page-header-subtitle">Defina limites mensais por categoria e acompanhe seus gastos</p>
        </div>
        <div className="page-header-actions">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor="budget-month" className="filter-label">Período</label>
            <select
              id="budget-month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="form-select"
              style={{ width: 'auto', minWidth: '200px' }}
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
            Novo orçamento
          </Button>
        </div>
      </header>

      <div className="summary-grid">
        <Card className="summary-card balance">
          <p className="summary-card-label">Total orçado</p>
          <p className="summary-card-value">{formatCurrency(totalBudget)}</p>
        </Card>
        <Card className="summary-card expense">
          <p className="summary-card-label">Total gasto</p>
          <p className="summary-card-value">{formatCurrency(totalSpent)}</p>
        </Card>
        <Card className="summary-card income">
          <p className="summary-card-label">Disponível</p>
          <p className="summary-card-value">{formatCurrency(totalRemaining)}</p>
        </Card>
      </div>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Orçamentos por categoria</h2>
        </div>

        {budgetProgress.length === 0 ? (
          <Card className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <Wallet size={28} strokeWidth={1.5} />
            </div>
            {categories.length === 0 ? (
              <>
                <h3 className="empty-state-title">Crie uma categoria de despesa</h3>
                <p className="empty-state-description">
                  Orçamentos são definidos por categoria de despesa. Crie a primeira em Categorias.
                </p>
                <Button variant="primary" onClick={() => onNavigate?.('categories')}>
                  Criar categoria de despesa
                </Button>
              </>
            ) : (
              <>
                <h3 className="empty-state-title">Nenhum orçamento definido</h3>
                <p className="empty-state-description">
                  Crie seu primeiro orçamento para começar a controlar seus gastos por categoria.
                </p>
                <Button variant="primary" onClick={() => handleOpenModal()}>
                  Criar orçamento
                </Button>
              </>
            )}
          </Card>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
            {budgetProgress.map((budget) => {
              const category = getCategory(budget.categoryId)
              return (
                <Card key={budget.id} className="card-hover">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">{category?.name || 'Categoria desconhecida'}</h3>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(budget)}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(budget.id)}>
                        Excluir
                      </Button>
                    </div>
                  </div>
                  <CardContent>
                    <div className="budget-info">
                      <div>
                        <p>Gasto no mês</p>
                        <h3 style={{ color: 'var(--color-danger)' }}>{formatCurrency(budget.spent)}</h3>
                      </div>
                      <div>
                        <p>Limite</p>
                        <h3>{formatCurrency(budget.limit)}</h3>
                      </div>
                    </div>
                    <div className="progress">
                      <div
                        className={`progress-fill ${budget.status}`}
                        style={{ width: `${Math.min(budget.percentage, 100)}%` }}
                      ></div>
                    </div>
                    <p className={`budget-remaining ${budget.status}`}>
                      {budget.percentage >= 100
                        ? `${formatCurrency(budget.spent - budget.limit)} acima do limite`
                        : `${formatCurrency(budget.remaining)} disponíveis`}
                    </p>
                    {budget.percentage >= 80 && budget.percentage < 100 && (
                      <Badge variant="warning" style={{ marginTop: '8px', display: 'inline-block' }}>
                        Acima de 80%
                      </Badge>
                    )}
                    {budget.percentage >= 100 && (
                      <Badge variant="danger" style={{ marginTop: '8px', display: 'inline-block' }}>
                        Limite excedido
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingBudget ? 'Editar orçamento' : 'Novo orçamento'}
        size="md"
      >
        <form onSubmit={handleSubmit} noValidate>
          <Select
            label="Categoria"
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            error={errors.categoryId}
            options={categories.map(c => ({ value: c.id, label: c.name }))}
            placeholder="Selecione uma categoria"
            required
          />
          {categories.length === 0 && (
            <p className="form-hint" role="status">
              Crie uma categoria de despesa antes de definir um orçamento.
            </p>
          )}
          <Input
            label="Limite mensal"
            type="number"
            step="0.01"
            min="0.01"
            value={formData.limit}
            onChange={(e) => setFormData({ ...formData, limit: e.target.value })}
            error={errors.limit}
            placeholder="Ex: 500.00"
            required
          />
          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              {editingBudget ? 'Salvar alterações' : 'Criar orçamento'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Budgets