import { StatusBadge } from '../common'
import '../../App.css'

function RecurringBills({ bills, currencyFormatter, onManage }) {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)

  const getStatus = (bill) => {
    if (bill.status === 'paid') return 'paid'
    const vencimento = new Date(`${bill.dueDate}T00:00:00`)
    if (Number.isNaN(vencimento.getTime())) return 'pending'
    return vencimento < hoje ? 'overdue' : 'pending'
  }

  const getFrequencyLabel = (frequency) => {
    const labels = {
      weekly: 'Semanal',
      biweekly: 'Quinzenal',
      monthly: 'Mensal',
      quarterly: 'Trimestral',
      semiannual: 'Semestral',
      yearly: 'Anual'
    }
    return labels[frequency] || frequency
  }

  return (
    <div className="recurring-bills">
      <div className="recurring-bills-header">
        <h3 className="recurring-bills-title">
          Contas recorrentes
          <span className="recurring-bills-count">({bills.length})</span>
        </h3>
        {onManage && (
          <button className="btn btn-ghost btn-sm" onClick={onManage}>
            Gerenciar
          </button>
        )}
      </div>
      <div className="recurring-bills-list">
        {bills.length > 0 ? (
          bills.map((bill) => {
            const status = getStatus(bill)
            const vencimento = new Date(`${bill.dueDate}T00:00:00`)

            return (
              <div key={bill.id} className="recurring-bill-item">
                <div className="recurring-bill-info">
                  <p className="recurring-bill-name">{bill.description}</p>
                  <span className="recurring-bill-meta">
                    Vencimento: {vencimento.toLocaleDateString('pt-BR')} • {getFrequencyLabel(bill.frequency)}
                  </span>
                  <StatusBadge status={status} />
                </div>
                <p className="recurring-bill-amount">{currencyFormatter(bill.amount)}</p>
              </div>
            )
          })
        ) : (
          <div className="recurring-bill-empty">
            <h3 className="recurring-bill-empty-title">Tudo em dia</h3>
            <p className="recurring-bill-empty-description">Nenhuma conta vencendo neste período.</p>
            {onManage && (
              <button className="btn btn-primary btn-sm" style={{ marginTop: '16px' }} onClick={onManage}>
                Adicionar conta recorrente
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default RecurringBills