import { useState, useEffect } from 'react'
import { CalendarClock } from 'lucide-react'
import { dataService } from '../../services/dataService'
import { formatCurrency, formatDate } from '../../utils/formatters'
import {
  Button,
  Input,
  Select,
  Modal,
  Card,
  CardContent,
  Badge,
  StatusBadge,
  useFeedback
} from '../../components/common'
import '../../App.css'

const FREQUENCIES = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quinzenal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'yearly', label: 'Anual' }
]

const FREQUENCY_LABELS = {
  weekly: 'Semanal',
  biweekly: 'Quinzenal',
  monthly: 'Mensal',
  quarterly: 'Trimestral',
  semiannual: 'Semestral',
  yearly: 'Anual'
}

const DAY_BASED_FREQUENCIES = ['monthly', 'quarterly', 'semiannual', 'yearly']

function getTodayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function getMonthStartString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
}

function createEmptyForm() {
  return {
    description: '',
    amount: '',
    categoryId: '',
    dueDay: '',
    frequency: 'monthly',
    startDate: getTodayString(),
    endDate: ''
  }
}

function RecurringBillsPage() {
  const { confirm, notify } = useFeedback()
  const [bills, setBills] = useState([])
  const [nextOccurrences, setNextOccurrences] = useState({})
  const [upcomingOccurrences, setUpcomingOccurrences] = useState([])
  const [categories, setCategories] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingBill, setEditingBill] = useState(null)
  const [formData, setFormData] = useState(createEmptyForm())
  const [errors, setErrors] = useState({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const allBills = dataService.recurringBills.getAll()
    const monthStart = getMonthStartString()
    const nextByBill = {}

    allBills.forEach((bill) => {
      // Start at the first day of the current month so an overdue occurrence is
      // visible instead of silently jumping to next month.
      nextByBill[bill.id] = dataService.recurringBills.getNextOccurrence(bill.id, monthStart)
    })

    setBills(allBills)
    setNextOccurrences(nextByBill)
    setUpcomingOccurrences(dataService.recurringBills.getUpcoming(60, monthStart))
    setCategories(dataService.categories.getByType('expense'))
  }

  const getCategory = (categoryId) => categories.find(c => c.id === categoryId)

  const getOccurrenceStatus = (occurrence) => {
    if (!occurrence) return 'completed'
    if (occurrence.status === 'paid') return 'paid'
    return occurrence.dueDate < getTodayString() ? 'overdue' : 'pending'
  }

  const isDayBased = DAY_BASED_FREQUENCIES.includes(formData.frequency)

  const handleOpenModal = (bill = null) => {
    if (bill) {
      const startDate = bill.startDate || bill.dueDate || getTodayString()
      const anchor = new Date(`${startDate}T00:00:00`)

      setEditingBill(bill)
      setFormData({
        description: bill.description,
        amount: String(bill.amount),
        categoryId: bill.categoryId || '',
        dueDay: String(bill.dueDay || anchor.getDate()),
        frequency: bill.frequency || 'monthly',
        startDate,
        endDate: bill.endDate || ''
      })
    } else {
      setEditingBill(null)
      setFormData(createEmptyForm())
    }

    setErrors({})
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingBill(null)
    setFormData(createEmptyForm())
    setErrors({})
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.description.trim()) newErrors.description = 'Informe a descrição'
    if (!formData.amount || Number(formData.amount) <= 0) newErrors.amount = 'Informe um valor válido'
    if (!formData.startDate) newErrors.startDate = 'Informe a data de início'

    if (isDayBased) {
      const dueDay = Number(formData.dueDay)
      if (!formData.dueDay || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
        newErrors.dueDay = 'Dia deve ser entre 1 e 31'
      }
    }

    if (formData.endDate && formData.startDate && formData.endDate < formData.startDate) {
      newErrors.endDate = 'A data final deve ser posterior à data de início'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!validateForm()) return

    const anchor = new Date(`${formData.startDate}T00:00:00`)
    const dueDay = isDayBased ? Number(formData.dueDay) : anchor.getDate()

    const billData = {
      description: formData.description.trim(),
      amount: Number(formData.amount),
      categoryId: formData.categoryId || null,
      dueDay,
      startDate: formData.startDate,
      dueDate: formData.startDate,
      endDate: formData.endDate || null,
      frequency: formData.frequency
    }

    if (editingBill) {
      dataService.recurringBills.update(editingBill.id, billData)
      notify('Conta recorrente atualizada. As ocorrências futuras já refletem a nova configuração.')
    } else {
      dataService.recurringBills.create(billData)
      notify('Conta recorrente cadastrada com sucesso.')
    }

    loadData()
    handleCloseModal()
  }

  const handleDelete = async (id) => {
    const bill = bills.find(item => item.id === id)
    const paidCount = bill?.paidOccurrences?.length || 0

    const confirmed = await confirm({
      title: 'Excluir conta recorrente?',
      message: `As próximas ocorrências de "${bill?.description || 'conta selecionada'}" deixarão de ser geradas.`,
      warning: paidCount > 0
        ? `O histórico de ${paidCount} pagamento${paidCount !== 1 ? 's' : ''} desta conta também será removido, pois ele pertence ao cadastro da conta. As movimentações já lançadas não serão alteradas.`
        : 'Esta ação não afeta suas movimentações já lançadas.',
      confirmText: 'Excluir conta',
      variant: 'danger'
    })

    if (confirmed) {
      dataService.recurringBills.delete(id)
      notify('Conta recorrente excluída. As próximas ocorrências não serão mais geradas.', {
        tone: 'info'
      })
      loadData()
    }
  }

  const handleToggleOccurrence = (occurrence) => {
    const willBePaid = occurrence.status !== 'paid'
    dataService.recurringBills.toggleOccurrencePaid(
      occurrence.billId,
      occurrence.dueDate,
      willBePaid
    )
    notify(willBePaid ? 'Pagamento registrado.' : 'Pagamento desmarcado.', {
      tone: willBePaid ? 'success' : 'info'
    })
    loadData()
  }

  const handleToggleNext = (bill) => {
    const occurrence = nextOccurrences[bill.id]
    if (occurrence) handleToggleOccurrence(occurrence)
  }

  const pendingUpcoming = upcomingOccurrences.filter(occurrence => occurrence.status !== 'paid')
  const overdueUpcoming = pendingUpcoming.filter(occurrence => occurrence.dueDate < getTodayString())

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Contas recorrentes</h1>
          <p className="page-header-subtitle">Gerencie suas contas fixas e acompanhe vencimentos</p>
        </div>
        <div className="page-header-actions">
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Nova conta
          </Button>
        </div>
      </header>

      {bills.length === 0 ? (
        <Card className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <CalendarClock size={28} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">Nenhuma conta recorrente cadastrada</h3>
          <p className="empty-state-description">
            Cadastre suas contas fixas (aluguel, internet, assinaturas) para acompanhar os vencimentos automaticamente.
          </p>
          <Button variant="primary" onClick={() => handleOpenModal()}>
            Cadastrar primeira conta
          </Button>
        </Card>
      ) : (
        <>
          <div className="recurring-bills-grid">
            {bills.map((bill) => {
              const category = bill.categoryId ? getCategory(bill.categoryId) : null
              const nextOccurrence = nextOccurrences[bill.id]
              const nextStatus = getOccurrenceStatus(nextOccurrence)

              return (
                <Card key={bill.id} className="card-hover">
                  <div className="card-header">
                    <h3 className="card-title">
                      <span className="recurring-bill-title">
                        <span className="recurring-bill-icon" aria-hidden="true">
                          <CalendarClock size={20} strokeWidth={2} />
                        </span>
                        <span>{bill.description}</span>
                      </span>
                    </h3>
                    {nextOccurrence
                      ? <StatusBadge status={nextStatus} />
                      : <Badge variant="default">Encerrada</Badge>}
                  </div>
                  <CardContent>
                    <div className="recurring-bill-details">
                      <div>
                        <p className="recurring-bill-detail-label">Valor</p>
                        <p className="recurring-bill-detail-value recurring-bill-detail-value-danger">
                          {formatCurrency(bill.amount)}
                        </p>
                      </div>
                      <div>
                        <p className="recurring-bill-detail-label">Próximo vencimento</p>
                        <p className="recurring-bill-detail-value">
                          {nextOccurrence ? formatDate(nextOccurrence.dueDate) : 'Sem próximo vencimento'}
                        </p>
                      </div>
                    </div>

                    <div className="recurring-bill-meta-row">
                      <Badge variant="info">{FREQUENCY_LABELS[bill.frequency] || bill.frequency}</Badge>
                      {category && <Badge variant="default">{category.name}</Badge>}
                      {bill.endDate && <Badge variant="default">Até {formatDate(bill.endDate)}</Badge>}
                    </div>

                    <p className="recurring-bill-start">
                      Início: {formatDate(bill.startDate)} · Dia do vencimento: {bill.dueDay}
                    </p>

                    <div className="recurring-bill-actions">
                      {nextOccurrence && (
                        <Button
                          variant={nextOccurrence.status === 'paid' ? 'secondary' : 'success'}
                          size="sm"
                          onClick={() => handleToggleNext(bill)}
                        >
                          {nextOccurrence.status === 'paid' ? 'Desmarcar pagamento' : 'Marcar como pago'}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(bill)}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(bill.id)}>
                        Excluir
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <section className="section" aria-labelledby="upcoming-bills-title">
            <div className="section-header">
              <h2 id="upcoming-bills-title" className="section-title">
                Próximos vencimentos (60 dias)
              </h2>
              <p className="section-subtitle">
                {pendingUpcoming.length} pendente{pendingUpcoming.length !== 1 ? 's' : ''}
                {overdueUpcoming.length > 0 ? ` · ${overdueUpcoming.length} atrasada${overdueUpcoming.length !== 1 ? 's' : ''}` : ''}
              </p>
            </div>

            {upcomingOccurrences.length === 0 ? (
              <Card className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <CalendarClock size={28} strokeWidth={1.5} />
                </div>
                <h3 className="empty-state-title">Nenhum vencimento nos próximos 60 dias</h3>
                <p className="empty-state-description">
                  As ocorrências aparecem aqui conforme a frequência configurada em cada conta.
                </p>
              </Card>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Vencimento</th>
                      <th>Conta</th>
                      <th>Categoria</th>
                      <th>Valor</th>
                      <th>Status</th>
                      <th style={{ width: '150px' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcomingOccurrences.map((occurrence) => {
                      const category = occurrence.categoryId ? getCategory(occurrence.categoryId) : null
                      return (
                        <tr key={occurrence.id}>
                          <td>{formatDate(occurrence.dueDate)}</td>
                          <td>{occurrence.description}</td>
                          <td>{category ? category.name : '—'}</td>
                          <td style={{ fontWeight: 600 }}>{formatCurrency(occurrence.amount)}</td>
                          <td><StatusBadge status={getOccurrenceStatus(occurrence)} /></td>
                          <td>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleOccurrence(occurrence)}
                            >
                              {occurrence.status === 'paid' ? 'Desmarcar' : 'Marcar pago'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingBill ? 'Editar conta recorrente' : 'Nova conta recorrente'}
        size="md"
      >
        <form onSubmit={handleSubmit} noValidate>
          <Input
            name="description"
            label="Descrição"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            error={errors.description}
            placeholder="Ex: Aluguel, Internet, Netflix"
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
              placeholder="Ex: 1200.00"
              required
            />
            <Select
              name="frequency"
              label="Frequência"
              value={formData.frequency}
              onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
              error={errors.frequency}
              options={FREQUENCIES}
              required
            />
          </div>

          <Input
            name="startDate"
            label={isDayBased ? 'Data de início' : 'Primeira ocorrência'}
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            error={errors.startDate}
            required
          />

          {isDayBased && (
            <Input
              name="dueDay"
              label="Dia do vencimento"
              type="number"
              min="1"
              max="31"
              value={formData.dueDay}
              onChange={(e) => setFormData({ ...formData, dueDay: e.target.value })}
              error={errors.dueDay}
              placeholder="Ex: 10"
              required
            />
          )}

          <Input
            name="endDate"
            label="Data final (opcional)"
            type="date"
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            error={errors.endDate}
          />

          <Select
            name="categoryId"
            label="Categoria (opcional)"
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            options={categories.map(c => ({ value: c.id, label: c.name }))}
            placeholder="Selecione uma categoria"
          />

          <div className="card-footer">
            <Button variant="secondary" type="button" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              {editingBill ? 'Salvar alterações' : 'Cadastrar conta'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default RecurringBillsPage
