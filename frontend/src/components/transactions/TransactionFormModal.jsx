import { useEffect, useState } from 'react'
import { dataService } from '../../services/dataService'
import {
  Button,
  Input,
  Textarea,
  Select,
  Modal
} from '../common'

function getTodayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function createEmptyForm(type = 'expense') {
  return {
    description: '',
    amount: '',
    type,
    categoryId: '',
    date: getTodayString(),
    notes: ''
  }
}

const CATEGORY_TYPE_LABELS = {
  income: 'receita',
  expense: 'despesa',
  investment: 'investimento'
}

function formFromTransaction(transaction) {
  return {
    description: transaction.description,
    amount: String(transaction.amount),
    type: transaction.type,
    categoryId: transaction.categoryId || '',
    date: transaction.date,
    notes: transaction.notes || ''
  }
}

export function TransactionFormModal({
  isOpen,
  onClose,
  transaction = null,
  onSaved,
  defaultType = 'expense'
}) {
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [formData, setFormData] = useState(() =>
    transaction ? formFromTransaction(transaction) : createEmptyForm(defaultType)
  )
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return

    const controller = new AbortController()
    setCategoriesLoading(true)

    dataService.categories
      .getAll({ signal: controller.signal })
      .then(setCategories)
      .catch(error => {
        if (error?.name !== 'AbortError') {
          setSubmitError(error?.message || 'Não foi possível carregar as categorias.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCategoriesLoading(false)
      })

    return () => controller.abort()
  }, [isOpen])

  const availableCategories = categories.filter(c => c.type === formData.type)

  const validateForm = () => {
    const newErrors = {}
    if (!formData.description.trim()) newErrors.description = 'Informe a descrição'
    if (!formData.amount || Number(formData.amount) <= 0) newErrors.amount = 'Informe um valor válido'
    if (!formData.type) newErrors.type = 'Selecione o tipo'
    if (!formData.categoryId) newErrors.categoryId = 'Crie uma categoria antes de salvar esta movimentação.'
    if (!formData.date) newErrors.date = 'Informe a data'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm() || isSaving) return

    const transactionData = {
      description: formData.description.trim(),
      amount: Number(formData.amount),
      type: formData.type,
      categoryId: formData.categoryId,
      date: formData.date,
      notes: formData.notes.trim()
    }

    setIsSaving(true)
    setSubmitError('')

    try {
      const savedTransaction = transaction
        ? await dataService.transactions.update(transaction.id, transactionData)
        : await dataService.transactions.create(transactionData)

      onSaved?.(savedTransaction)
      onClose?.()
    } catch (error) {
      // Mantém o formulário aberto e os dados preenchidos em caso de falha.
      setSubmitError(error?.message || 'Não foi possível salvar a movimentação.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={transaction ? 'Editar movimentação' : 'Nova movimentação'}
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
          options={availableCategories.map(c => ({ value: c.id, label: c.name }))}
          placeholder={categoriesLoading ? 'Carregando categorias…' : 'Selecione uma categoria'}
          disabled={categoriesLoading}
          required
        />
        {availableCategories.length === 0 && !categoriesLoading && (
          <p className="form-hint" role="status">
            Nenhuma categoria de {CATEGORY_TYPE_LABELS[formData.type]} cadastrada. Crie uma em Categorias.
          </p>
        )}
        <Textarea
          name="notes"
          label="Observações (opcional)"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Detalhes adicionais..."
          rows={3}
        />
        {submitError && (
          <p className="form-error" role="alert">{submitError}</p>
        )}
        <div className="card-footer">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" loading={isSaving}>
            {transaction ? 'Salvar alterações' : 'Salvar movimentação'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default TransactionFormModal
