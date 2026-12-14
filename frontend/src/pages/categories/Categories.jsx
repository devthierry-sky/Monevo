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
  Tooltip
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
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    type: 'expense',
    color: '#f85149',
    icon: 'CreditCard'
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    setCategories(dataService.categories.getAll())
    setTransactions(dataService.transactions.getAll())
  }

  const categoriesWithUsage = useMemo(() => {
    return categories.map(cat => {
      const linkedTransactions = transactions.filter(t => t.categoryId === cat.id)
      const totalAmount = linkedTransactions.reduce((sum, t) => sum + t.amount, 0)
      return {
        ...cat,
        transactionCount: linkedTransactions.length,
        totalAmount,
        canDelete: linkedTransactions.length === 0
      }
    })
  }, [categories, transactions])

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
        color: category.color,
        icon: normalizedIcon
      })
    } else {
      setEditingCategory(null)
      setFormData({
        name: '',
        type: 'expense',
        color: TYPE_COLORS.expense,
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
      color: '#f85149',
      icon: DEFAULT_ICONS[0].name
    })
    setErrors({})
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.name.trim()) newErrors.name = 'Informe o nome da categoria'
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
      color: formData.color,
      icon: formData.icon
    }

    if (editingCategory) {
      dataService.categories.update(editingCategory.id, categoryData)
    } else {
      dataService.categories.create(categoryData)
    }

    loadData()
    handleCloseModal()
  }

  const handleDelete = (id) => {
    const category = categoriesWithUsage.find(c => c.id === id)
    if (!category.canDelete) {
      alert('Não é possível excluir esta categoria pois ela possui movimentações vinculadas.')
      return
    }
    if (window.confirm('Tem certeza que deseja excluir esta categoria?')) {
      dataService.categories.delete(id)
      loadData()
    }
  }

  const handleTypeChange = (type) => {
    const defaultIcon = DEFAULT_ICONS.find(i => 
      (type === 'income' && ['DollarSign', 'Monitor', 'TrendingUp', 'Wallet'].includes(i.name)) ||
      (type === 'expense' && ['Home', 'Utensils', 'Bus', 'HeartPulse', 'BookOpen', 'Gamepad2', 'ShoppingBag', 'CreditCard'].includes(i.name)) ||
      (type === 'investment' && ['Landmark', 'BarChart', 'Package', 'Bitcoin', 'Gem'].includes(i.name))
    )
    setFormData(prev => ({
      ...prev,
      type,
      color: TYPE_COLORS[type],
      icon: defaultIcon?.name || DEFAULT_ICONS[0].name
    }))
  }

  const handleIconSelect = (icon) => {
    setFormData(prev => ({ ...prev, icon }))
  }

  const handleColorChange = (color) => {
    setFormData(prev => ({ ...prev, color }))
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

      <div className="tabs" role="tablist" aria-label="Filtrar por tipo">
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
                      background: category.color + '20',
                      borderRadius: '8px',
                      color: category.color
                    }}>
                      {getIconComponent(category.icon, category.color)}
                    </span>
                    <span>{category.name}</span>
                  </span>
                </h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <TypeBadge type={category.type} />
                  {!category.canDelete && (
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
                      background: category.color,
                      border: '2px solid var(--color-border-primary)'
                    }}></span>
                    <span style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>Cor: {category.color}</span>
                  </div>
                  <span style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                    {category.transactionCount} movimentação{category.transactionCount !== 1 ? 'ões' : ''}
                  </span>
                </div>

                {category.transactionCount > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', marginBottom: '4px' }}>Total movimentado</p>
                    <p style={{ fontSize: '18px', fontWeight: '600', color: category.color }}>
                      {formatCurrency(category.totalAmount)}
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenModal(category)}
                    disabled={!category.canDelete}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(category.id)}
                    disabled={!category.canDelete}
                  >
                    Excluir
                  </Button>
                  {!category.canDelete && (
                    <Button variant="ghost" size="sm" disabled>
                      Em uso
                    </Button>
                  )}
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
                  style={{ '--type-color': TYPE_COLORS[value] }}
                >
                  <span className="type-option-dot" aria-hidden="true"></span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Cor</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {Object.entries(TYPE_COLORS).map(([type, color]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleColorChange(color)}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    border: formData.color === color ? '3px solid var(--color-text-primary)' : '2px solid var(--color-border-primary)',
                    background: color,
                    cursor: 'pointer',
                    transition: 'transform 0.15s, border-color 0.15s'
                  }}
                  onMouseOver={(e) => e.target.style.transform = 'scale(1.1)'}
                  onMouseOut={(e) => e.target.style.transform = 'scale(1)'}
                  aria-label={`Cor ${color}`}
                  aria-pressed={formData.color === color}
                ></button>
              ))}
            </div>
            <input
              type="color"
              value={formData.color}
              onChange={(e) => handleColorChange(e.target.value)}
              style={{ display: 'none' }}
              id="category-color"
            />
            <label htmlFor="category-color" style={{ display: 'block', marginTop: '8px', fontSize: '12px', color: 'var(--color-text-tertiary)' }}>
              Ou escolha uma cor personalizada
            </label>
          </div>
          <div className="form-group">
            <label className="form-label">Ícone</label>
            <div className="icon-picker-grid">
              {DEFAULT_ICONS.map((icon) => {
                const IconComponent = icon.component
                const isSelected = formData.icon === icon.name
                return (
                  <Tooltip key={icon.name} content={icon.label} position="top">
                    <button
                      type="button"
                      onClick={() => handleIconSelect(icon.name)}
                      className={`icon-picker ${isSelected ? 'selected' : ''}`}
                      style={{
                        background: isSelected ? formData.color + '20' : 'var(--color-bg-tertiary)',
                        border: isSelected ? `2px solid ${formData.color}` : '1px solid var(--color-border-primary)'
                      }}
                      aria-label={`Ícone ${icon.label}`}
                      aria-pressed={isSelected}
                    >
                      <IconComponent size={22} color={isSelected ? formData.color : 'var(--color-text-secondary)'} />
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