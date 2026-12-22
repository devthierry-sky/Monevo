import { useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { dataService } from '../../services/dataService'
import { getNextOccurrenceForBill, getUpcomingOccurrences } from '../../services/recurringOccurrences'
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
  useFeedback,
  LoadingState,
  ErrorState
} from '../../components/common'
import { useAsyncData } from '../../hooks/useAsyncData'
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

const AMOUNT_MODES = [
  { value: 'fixed', label: 'Fixo' },
  { value: 'variable', label: 'Variável' }
]

const EMPTY_DATA = {
  bills: [],
  categories: [],
  nextOccurrences: {},
  upcomingOccurrences: []
}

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
    amountMode: 'fixed',
    categoryId: '',
    dueDay: '',
    frequency: 'monthly',
    startDate: getTodayString(),
    endDate: ''
  }
}

function RecurringBillsPage() {
  const { confirm, notify } = useFeedback()
  const { data, loading, error, reload } = useAsyncData(async ({ signal }) => {
    const [bills, transactions, categories] = await Promise.all([
      dataService.recurringBills.getAll({ signal }),
      dataService.transactions.getAll({ signal }),
      dataService.categories.getByType('expense', { signal })
    ])

    const monthStart = getMonthStartString()
    const nextByBill = {}
    bills.forEach(bill => {
      // Start at the first day of the current month so an overdue occurrence is
      // visible instead of silently jumping to next month.
      nextByBill[bill.id] = getNextOccurrenceForBill(bill, transactions, monthStart)
    })

    return {
      bills,
      categories,
      nextOccurrences: nextByBill,
      upcomingOccurrences: getUpcomingOccurrences(bills, transactions, 60, monthStart)
    }
  }, [])
  const bills = data?.bills ?? EMPTY_DATA.bills
  const categories = data?.categories ?? EMPTY_DATA.categories
  const nextOccurrences = data?.nextOccurrences ?? EMPTY_DATA.nextOccurrences
  const upcomingOccurrences = data?.upcomingOccurrences ?? EMPTY_DATA.upcomingOccurrences
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingBill, setEditingBill] = useState(null)
  const [formData, setFormData] = useState(createEmptyForm())
  const [errors, setErrors] = useState({})
  const [editingOccurrence, setEditingOccurrence] = useState(null)
  const [occurrenceAmount, setOccurrenceAmount] = useState('')
  const [occurrenceError, setOccurrenceError] = useState('')
  const [isSavingAmount, setIsSavingAmount] = useState(false)
  const [isSavingBill, setIsSavingBill] = useState(false)
  const [busyOccurrence, setBusyOccurrence] = useState(null)

  const loadData = reload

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
        amountMode: bill.amountMode || 'fixed',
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

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm() || isSavingBill) return

    const anchor = new Date(`${formData.startDate}T00:00:00`)
    const dueDay = isDayBased ? Number(formData.dueDay) : anchor.getDate()

    const billData = {
      description: formData.description.trim(),
      amount: Number(formData.amount),
      amountMode: formData.amountMode,
      categoryId: formData.categoryId || null,
      dueDay,
      startDate: formData.startDate,
      endDate: formData.endDate || null,
      frequency: formData.frequency
    }

    setIsSavingBill(true)
    try {
      if (editingBill) {
        await dataService.recurringBills.update(editingBill.id, billData)
        notify('Conta recorrente atualizada. As ocorrências futuras já refletem a nova configuração.')
      } else {
        await dataService.recurringBills.create(billData)
        notify('Conta recorrente cadastrada com sucesso.')
      }

      loadData()
      handleCloseModal()
    } catch (saveError) {
      notify(saveError?.message || 'Não foi possível salvar a conta recorrente.', { tone: 'error' })
    } finally {
      setIsSavingBill(false)
    }
  }

  const handleDelete = async (id) => {
    const bill = bills.find(item => item.id === id)
    const paidCount = bill?.paidOccurrences?.length || 0

    const confirmed = await confirm({
      title: 'Excluir conta recorrente?',
      message: `As próximas ocorrências de "${bill?.description || 'conta selecionada'}" deixarão de ser geradas.`,
      warning: paidCount > 0
        ? 'Os marcadores de pagamento serão removidos do cadastro da conta. As despesas já geradas permanecem em Movimentações.'
        : 'Esta ação não afeta suas movimentações já lançadas.',
      confirmText: 'Excluir conta',
      variant: 'danger'
    })

    if (confirmed) {
      try {
        await dataService.recurringBills.delete(id)
        notify('Conta recorrente excluída. As próximas ocorrências não serão mais geradas.', {
          tone: 'info'
        })
        loadData()
      } catch (deleteError) {
        notify(deleteError?.message || 'Não foi possível excluir a conta recorrente.', { tone: 'error' })
      }
    }
  }

  const handleToggleOccurrence = async (occurrence) => {
    if (busyOccurrence) return

    const key = `${occurrence.billId}-${occurrence.dueDate}`
    const willBePaid = occurrence.status !== 'paid'
    setBusyOccurrence(key)

    try {
      const result = await dataService.recurringBills.toggleOccurrencePaid(
        occurrence.billId,
        occurrence.dueDate,
        willBePaid
      )

      if (result) {
        if (!willBePaid) {
          notify(result.message || 'Pagamento desmarcado.', {
            tone: 'info'
          })
        } else if (result.created) {
          notify('Pagamento registrado e despesa criada em Movimentações.', {
            tone: 'success'
          })
        } else {
          notify('Pagamento já estava registrado; nenhuma nova despesa foi criada.', {
            tone: 'success'
          })
        }
      }

      loadData()
    } catch (toggleError) {
      notify(toggleError?.message || 'Não foi possível atualizar o pagamento.', { tone: 'error' })
    } finally {
      setBusyOccurrence(null)
    }
  }

  const handleToggleNext = (bill) => {
    const occurrence = nextOccurrences[bill.id]
    if (occurrence) handleToggleOccurrence(occurrence)
  }

  const handleOpenOccurrenceAmount = (occurrence) => {
    setEditingOccurrence(occurrence)
    setOccurrenceAmount(String(occurrence.amount))
    setOccurrenceError('')
  }

  const handleCloseOccurrenceAmount = () => {
    setEditingOccurrence(null)
    setOccurrenceAmount('')
    setOccurrenceError('')
  }

  const handleSaveOccurrenceAmount = async (event) => {
    event.preventDefault()
    if (!editingOccurrence || isSavingAmount) return

    const numericAmount = Number(occurrenceAmount)
    if (!occurrenceAmount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setOccurrenceError('Informe um valor válido')
      return
    }

    if (editingOccurrence.status === 'paid') {
      const confirmed = await confirm({
        title: 'Atualizar ocorrência já paga?',
        message: 'Esta ocorrência já foi paga. Ao salvar, a despesa vinculada será atualizada; nenhuma nova despesa será criada.',
        confirmText: 'Salvar valor',
        variant: 'danger'
      })
      if (!confirmed) return
    }

    setIsSavingAmount(true)
    try {
      const result = await dataService.recurringBills.setOccurrenceAmount(
        editingOccurrence.billId,
        editingOccurrence.dueDate,
        numericAmount
      )
      notify(
        result?.transactionUpdated
          ? 'Valor da ocorrência atualizado e despesa vinculada ajustada.'
          : 'Valor da ocorrência atualizado.'
      )
      handleCloseOccurrenceAmount()
      loadData()
    } catch (error) {
      if (error?.field === 'amount') {
        setOccurrenceError(error.message || 'Informe um valor válido')
      } else {
        notify(error?.message || 'Não foi possível atualizar o valor da ocorrência.', { tone: 'error' })
      }
    } finally {
      setIsSavingAmount(false)
    }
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

      {error && <ErrorState message={error.message} onRetry={reload} />}

      {loading && !data ? (
        <LoadingState />
      ) : bills.length === 0 ? (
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
                        <p className="recurring-bill-detail-label">
                          {bill.amountMode === 'variable' ? 'Valor padrão' : 'Valor'}
                        </p>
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
                      {bill.amountMode === 'variable' && <Badge variant="warning">Valor variável</Badge>}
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
                          disabled={Boolean(busyOccurrence)}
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
                      <th style={{ width: '210px' }}>Ações</th>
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
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                              {occurrence.amountMode === 'variable' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenOccurrenceAmount(occurrence)}
                                  aria-label={`Editar valor da ocorrência de ${formatDate(occurrence.dueDate)}`}
                                >
                                  Editar valor
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleOccurrence(occurrence)}
                                disabled={Boolean(busyOccurrence)}
                              >
                                {occurrence.status === 'paid' ? 'Desmarcar' : 'Marcar pago'}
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
              label={formData.amountMode === 'variable' ? 'Valor padrão' : 'Valor'}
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

          <Select
            name="amountMode"
            label="Tipo de valor"
            value={formData.amountMode}
            onChange={(e) => setFormData({ ...formData, amountMode: e.target.value })}
            options={AMOUNT_MODES}
          />

          {formData.amountMode === 'variable' && (
            <p className="form-hint">
              Cada ocorrência pode ter um valor próprio, ajustado em Próximos vencimentos.
            </p>
          )}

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
            <Button variant="primary" type="submit" loading={isSavingBill}>
              {editingBill ? 'Salvar alterações' : 'Cadastrar conta'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingOccurrence)}
        onClose={handleCloseOccurrenceAmount}
        title="Editar valor da ocorrência"
        size="sm"
      >
        {editingOccurrence && (
          <form onSubmit={handleSaveOccurrenceAmount} noValidate>
            <div className="occurrence-amount-summary">
              <p className="occurrence-amount-description">{editingOccurrence.description}</p>
              <p className="occurrence-amount-date">Vencimento: {formatDate(editingOccurrence.dueDate)}</p>
              {editingOccurrence.status === 'paid' && <Badge variant="success">Paga</Badge>}
            </div>

            <Input
              name="occurrenceAmount"
              label="Valor da ocorrência"
              type="number"
              step="0.01"
              min="0.01"
              value={occurrenceAmount}
              onChange={(e) => {
                setOccurrenceAmount(e.target.value)
                if (occurrenceError) setOccurrenceError('')
              }}
              error={occurrenceError}
              required
            />

            {editingOccurrence.status === 'paid' && (
              <p className="form-hint">
                Esta ocorrência já foi paga. Ao salvar, a despesa vinculada será atualizada; nenhuma nova despesa será criada.
              </p>
            )}

            <div className="card-footer">
              <Button variant="secondary" type="button" onClick={handleCloseOccurrenceAmount} disabled={isSavingAmount}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit" loading={isSavingAmount}>
                Salvar valor
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

export default RecurringBillsPage
