import { useState, useEffect, useMemo } from 'react'
import { dataService } from '../../services/dataService'
import { formatCurrency } from '../../utils/formatters'
import {
  Button,
  Input,
  Modal,
  Card,
  CardContent,
  Badge,
  TypeBadge,
  Tooltip,
  useFeedback
} from '../../components/common'
import { 
  DollarSign, 
  Monitor, 
  TrendingUp, 
  Wallet, 
  Home, 
  Utensils, 
  Bus, 
  HeartPulse, 
  BookOpen, 
  Gamepad2, 
  ShoppingBag, 
  CreditCard, 
  Landmark, 
  BarChart, 
  Package, 
  Bitcoin,
  Gem,
  Tags
} from 'lucide-react'
import '../../App.css'

// Icon component mapping
const iconComponentMap = {
  DollarSign,
  Monitor,
  TrendingUp,
  Wallet,
  Home,
  Utensils,
  Bus,
  HeartPulse,
  BookOpen,
  Gamepad2,
  ShoppingBag,
  CreditCard,
  Landmark,
  BarChart,
  Package,
  Bitcoin,
  Gem
}

const LEGACY_ICON_MAP = {
  '💰': 'DollarSign',
  '💻': 'Monitor',
  '📈': 'TrendingUp',
  '💵': 'Wallet',
  '🏠': 'Home',
  '🍔': 'Utensils',
  '🚌': 'Bus',
  '🏥': 'HeartPulse',
  '📚': 'BookOpen',
  '🎮': 'Gamepad2',
  '🛍️': 'ShoppingBag',
  '🛍': 'ShoppingBag',
  '💸': 'CreditCard',
  '🏛️': 'Landmark',
  '🏛': 'Landmark',
  '📊': 'BarChart',
  '📦': 'Package',
  '₿': 'Bitcoin',
  '💎': 'Gem'
}

function getIconComponent(iconName, color) {
  const resolvedName = iconComponentMap[iconName] ? iconName : LEGACY_ICON_MAP[iconName]
  const IconComponent = iconComponentMap[resolvedName]
  if (IconComponent) {
    return <IconComponent size={24} color={color} />
  }
  return <span style={{ fontSize: '20px' }}>{iconName}</span>
}

const TYPE_COLORS = {
  income: '#3fb950',
  expense: '#f85149',
  investment: '#1f6feb'
}

const TYPE_LABELS = {
  income: 'Receitas',
  expense: 'Despesas',
  investment: 'Investimentos'
}

const DEFAULT_CATEGORY_IDS = new Set(
  Array.from({ length: 17 }, (_, index) => `cat-${index + 1}`)
)

const DEFAULT_ICONS = [
  { name: 'DollarSign', component: DollarSign, label: 'Dinheiro' },
  { name: 'Monitor', component: Monitor, label: 'Freelance' },
  { name: 'TrendingUp', component: TrendingUp, label: 'Investimentos' },
  { name: 'Wallet', component: Wallet, label: 'Outras receitas' },
  { name: 'Home', component: Home, label: 'Moradia' },
  { name: 'Utensils', component: Utensils, label: 'Alimentação' },
  { name: 'Bus', component: Bus, label: 'Transporte' },
  { name: 'HeartPulse', component: HeartPulse, label: 'Saúde' },
  { name: 'BookOpen', component: BookOpen, label: 'Educação' },
  { name: 'Gamepad2', component: Gamepad2, label: 'Lazer' },
  { name: 'ShoppingBag', component: ShoppingBag, label: 'Compras' },
  { name: 'CreditCard', component: CreditCard, label: 'Outras despesas' },
  { name: 'Landmark', component: Landmark, label: 'Renda Fixa' },
  { name: 'BarChart', component: BarChart, label: 'Renda Variável' },
  { name: 'Package', component: Package, label: 'Fundos' },
  { name: 'Bitcoin', component: Bitcoin, label: 'Cripto' },
  { name: 'Gem', component: Gem, label: 'Outros investimentos' }
]

function Categories() {
  const { confirm, notify } = useFeedback()
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [budgets, setBudgets] = useState([])
  const [goals, setGoals] = useState([])
  const [recurringBills, setRecurringBills] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    type: 'expense',
    icon: 'CreditCard'
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    setCategories(dataService.categories.getAll())
    setTransactions(dataService.transactions.getAll())
    setBudgets(dataService.budgets.getAll())
    setGoals(dataService.goals.getAll())
    setRecurringBills(dataService.recurringBills.getAll())
  }

  const categoriesWithUsage = useMemo(() => {
    return categories.map(cat => {
      const linkedTransactions = transactions.filter(t => t.categoryId === cat.id)
      const linkedBudgets = budgets.filter(b => b.categoryId === cat.id)
      const linkedGoals = goals.filter(g => g.categoryId === cat.id)
      const linkedBills = recurringBills.filter(b => b.categoryId === cat.id)
      const totalAmount = linkedTransactions.reduce((sum, t) => sum + t.amount, 0)
      const referenceCount =
        linkedTransactions.length +
        linkedBudgets.length +
        linkedGoals.length +
        linkedBills.length
      const isDefault = DEFAULT_CATEGORY_IDS.has(cat.id)

      return {
        ...cat,
        transactionCount: linkedTransactions.length,
        budgetCount: linkedBudgets.length,
        goalCount: linkedGoals.length,
        recurringBillCount: linkedBills.length,
        referenceCount,
        totalAmount,
        isDefault,
        canDelete: !isDefault && referenceCount === 0
      }
    })
  }, [categories, transactions, budgets, goals, recurringBills])

  const filteredCategories = useMemo(() => {
    if (activeTab === 'all') return categoriesWithUsage
    return categoriesWithUsage.filter(c => c.type === activeTab)
  }, [categoriesWithUsage, activeTab])

  const handleOpenModal = (category = null) => {
    if (category) {
      const normalizedIcon = iconComponentMap[category.icon]
        ? category.icon
        : LEGACY_ICON_MAP[category.icon] || DEFAULT_ICONS[0].name

      setEditingCategory(category)
      setFormData({
        name: category.name,
        type: category.type,
        icon: normalizedIcon
      })
    } else {
      setEditingCategory(null)
      setFormData({
        name: '',
        type: 'expense',
        icon: DEFAULT_ICONS[0].name
      })
    }
    setErrors({})
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingCategory(null)
    setFormData({
      name: '',
      type: 'expense',
      icon: DEFAULT_ICONS[0].name
    })
    setErrors({})
  }

  const validateForm = () => {
    const newErrors = {}
    const normalizedName = formData.name.trim().toLowerCase()
    const duplicate = categories.some(category =>
      category.id !== editingCategory?.id &&
      category.type === formData.type &&
      category.name.trim().toLowerCase() === normalizedName
    )

    if (!formData.name.trim()) newErrors.name = 'Informe o nome da categoria'
    if (duplicate) newErrors.name = 'Já existe uma categoria com este nome neste tipo'
    if (!formData.type) newErrors.type = 'Selecione o tipo'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validateForm()) return

    const categoryData = {
      name: formData.name.trim(),
      type: formData.type,
      color: TYPE_COLORS[formData.type],
      icon: formData.icon
    }

    if (editingCategory) {
      dataService.categories.update(editingCategory.id, categoryData)
      notify('Categoria atualizada com sucesso.')
    } else {
      dataService.categories.create(categoryData)
      notify('Categoria criada com sucesso.')
    }

    loadData()
    handleCloseModal()
  }

  const getUsageSummary = (category) => {
    const parts = []
    if (category.transactionCount > 0) {
      parts.push(`${category.transactionCount} movimenta${category.transactionCount !== 1 ? 'ções' : 'ção'}`)
    }
    if (category.budgetCount > 0) {
      parts.push(`${category.budgetCount} orçamento${category.budgetCount !== 1 ? 's' : ''}`)
    }
    if (category.goalCount > 0) {
      parts.push(`${category.goalCount} meta${category.goalCount !== 1 ? 's' : ''}`)
    }
    if (category.recurringBillCount > 0) {
      parts.push(`${category.recurringBillCount} conta${category.recurringBillCount !== 1 ? 's' : ''} recorrente${category.recurringBillCount !== 1 ? 's' : ''}`)
    }
    return parts.join(' · ')
  }

  const handleDelete = async (id) => {
    const category = categoriesWithUsage.find(c => c.id === id)
    if (!category) return

    if (category.isDefault) {
      await confirm({
        title: 'Categoria padrão',
        message: `"${category.name}" é uma categoria padrão do Monevo e não pode ser excluída.`,
        warning: 'Você ainda pode editar o nome, a cor e o ícone. O tipo permanece bloqueado para manter a consistência dos dados.',
        showCancel: false,
        confirmText: 'Entendi',
        variant: 'primary'
      })
      return
    }

    if (category.referenceCount > 0) {
      await confirm({
        title: 'Categoria em uso',
        message: `"${category.name}" não pode ser excluída porque ainda possui vínculos.`,
        warning: `Vínculos encontrados: ${getUsageSummary(category)}. Substitua ou remova esses vínculos antes de excluir a categoria.`,
        showCancel: false,
        confirmText: 'Entendi',
        variant: 'primary'
      })
      return
    }

    const confirmed = await confirm({
      title: 'Excluir categoria?',
      message: `A categoria "${category.name}" será removida permanentemente.`,
      warning: 'Esta ação não pode ser desfeita.',
      confirmText: 'Excluir categoria',
      variant: 'danger'
    })

    if (confirmed) {
      dataService.categories.delete(id)
      notify('Categoria excluída com sucesso.')
      loadData()
    }
  }

  const typeLocked = Boolean(
    editingCategory && (editingCategory.isDefault || editingCategory.referenceCount > 0)
  )

  const handleTypeChange = (type) => {
    if (typeLocked) return

    const defaultIcon = DEFAULT_ICONS.find(i => 
      (type === 'income' && ['DollarSign', 'Monitor', 'TrendingUp', 'Wallet'].includes(i.name)) ||
      (type === 'expense' && ['Home', 'Utensils', 'Bus', 'HeartPulse', 'BookOpen', 'Gamepad2', 'ShoppingBag', 'CreditCard'].includes(i.name)) ||
      (type === 'investment' && ['Landmark', 'BarChart', 'Package', 'Bitcoin', 'Gem'].includes(i.name))
    )
    setFormData(prev => ({
      ...prev,
      type,
      icon: defaultIcon?.name || DEFAULT_ICONS[0].name
    }))
  }

  const handleIconSelect = (icon) => {
    setFormData(prev => ({ ...prev, icon }))
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Categorias</h1>
          <p className="page-header-subtitle">Gerencie suas categorias de receitas, despesas e investimentos</p>
        </div>
        <div className="page-header-actions">
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Nova categoria
          </Button>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Filtrar por tipo" style={{ marginBottom: '24px' }}>
        <button
          role="tab"
          aria-selected={activeTab === 'all'}
          className={`tab ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          Todas ({categoriesWithUsage.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'income'}
          className={`tab ${activeTab === 'income' ? 'active' : ''}`}
          onClick={() => setActiveTab('income')}
        >
          Receitas ({categoriesWithUsage.filter(c => c.type === 'income').length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'expense'}
          className={`tab ${activeTab === 'expense' ? 'active' : ''}`}
          onClick={() => setActiveTab('expense')}
        >
          Despesas ({categoriesWithUsage.filter(c => c.type === 'expense').length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'investment'}
          className={`tab ${activeTab === 'investment' ? 'active' : ''}`}
          onClick={() => setActiveTab('investment')}
        >
          Investimentos ({categoriesWithUsage.filter(c => c.type === 'investment').length})
        </button>
      </div>

      {filteredCategories.length === 0 ? (
        <Card className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <Tags size={28} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">
            {activeTab === 'all' ? 'Nenhuma categoria cadastrada' : `Nenhuma categoria de ${TYPE_LABELS[activeTab].toLowerCase()}`}
          </h3>
          <p className="empty-state-description">
            {activeTab === 'all'
              ? 'Crie suas primeiras categorias para organizar suas movimentações.'
              : `Adicione categorias do tipo "${TYPE_LABELS[activeTab].toLowerCase()}" para organizá-las.`}
          </p>
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Criar categoria
          </Button>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
          {filteredCategories.map((category) => (
            <Card key={category.id} className="card-hover">
              <div className="card-header">
                <h3 className="card-title">
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      fontSize: '24px',
                      width: '40px',
                      height: '40px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: TYPE_COLORS[category.type] + '20',
                      borderRadius: '8px',
                      color: TYPE_COLORS[category.type]
                    }}>
                      {getIconComponent(category.icon, TYPE_COLORS[category.type])}
                    </span>
                    <span>{category.name}</span>
                  </span>
                </h3>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <TypeBadge type={category.type} />
                  {category.isDefault && (
                    <Badge variant="default" size="sm">Padrão</Badge>
                  )}
                  {category.referenceCount > 0 && (
                    <Badge variant="warning" size="sm">Em uso</Badge>
                  )}
                </div>
              </div>
              <CardContent>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '4px',
                      background: TYPE_COLORS[category.type],
                      border: '2px solid var(--color-border-primary)'
                    }}></span>
                    <span style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>Tipo: {TYPE_LABELS[category.type]}</span>
                  </div>
                </div>

                {category.referenceCount > 0 && (
                  <p className="category-usage-summary">
                    Vínculos: {getUsageSummary(category)}
                  </p>
                )}

                {category.transactionCount > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', marginBottom: '4px' }}>Total movimentado</p>
                    <p style={{ fontSize: '18px', fontWeight: '600', color: TYPE_COLORS[category.type] }}>
                      {formatCurrency(category.totalAmount)}
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenModal(category)}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(category.id)}
                    aria-label={`Excluir categoria ${category.name}`}
                  >
                    Excluir
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingCategory ? 'Editar categoria' : 'Nova categoria'}
        size="md"
      >
        <form onSubmit={handleSubmit} noValidate>
          <Input
            name="category-name"
            label="Nome da categoria"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={errors.name}
            placeholder="Ex: Alimentação"
            required
          />
          <div className="form-group">
            <label className="form-label">Tipo</label>
            <div className="type-selector" role="tablist" aria-label="Tipo da categoria">
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <button
                  key={value}
                  role="tab"
                  aria-selected={formData.type === value}
                  className={`type-option ${formData.type === value ? 'active' : ''}`}
                  type="button"
                  onClick={() => handleTypeChange(value)}
                  disabled={typeLocked}
                  style={{ '--type-color': TYPE_COLORS[value] }}
                >
                  <span className="type-option-dot" aria-hidden="true"></span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            {typeLocked && (
              <p className="form-hint">
                O tipo não pode ser alterado porque esta categoria é padrão ou possui vínculos.
              </p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Ícone</label>
            <div className="icon-picker-grid">
              {DEFAULT_ICONS.map((icon) => {
                const IconComponent = icon.component
                const isSelected = formData.icon === icon.name
                const typeColor = TYPE_COLORS[formData.type]
                return (
                  <Tooltip key={icon.name} content={icon.label} position="top">
                    <button
                      type="button"
                      onClick={() => handleIconSelect(icon.name)}
                      className={`icon-picker ${isSelected ? 'selected' : ''}`}
                      style={{
                        background: isSelected ? typeColor + '20' : 'var(--color-bg-tertiary)',
                        border: isSelected ? `2px solid ${typeColor}` : '1px solid var(--color-border-primary)'
                      }}
                      aria-label={`Ícone ${icon.label}`}
                      aria-pressed={isSelected}
                    >
                      <IconComponent size={22} color={isSelected ? typeColor : 'var(--color-text-secondary)'} />
                    </button>
                  </Tooltip>
                )
              })}
            </div>
          </div>
          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              {editingCategory ? 'Salvar alterações' : 'Criar categoria'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Categories