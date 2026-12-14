import { Wallet } from 'lucide-react'
import '../../App.css'

function BudgetProgress({ budgets, totalLimit, totalSpent, currencyFormatter }) {
  const overallPercentage = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0
  const overallStatus = overallPercentage >= 100 ? 'danger' : overallPercentage >= 80 ? 'warning' : 'normal'
  const totalRemaining = totalLimit - totalSpent

  return (
    <>
      <div className="budget-overview">
        <div className="budget-overview-card">
          <div className="budget-info-grid">
            <div className="budget-info-item">
              <span className="budget-info-label">Total orçado</span>
              <span className="budget-info-value">{currencyFormatter(totalLimit)}</span>
            </div>
            <div className="budget-info-item">
              <span className="budget-info-label">Total gasto</span>
              <span className="budget-info-value expense">{currencyFormatter(totalSpent)}</span>
            </div>
            <div className="budget-info-item">
              <span className="budget-info-label">Disponível</span>
              <span className="budget-info-value">{currencyFormatter(totalRemaining)}</span>
            </div>
          </div>
          <div className="budget-progress-bar">
            <div className="progress">
              <div
                className={`progress-fill ${overallStatus}`}
                style={{ width: `${Math.min(overallPercentage, 100)}%` }}
              ></div>
            </div>
          </div>
          <p className={`budget-progress-text ${overallStatus}`}>
            {overallPercentage >= 100
              ? `${currencyFormatter(totalSpent - totalLimit)} acima do orçamento total`
              : `${currencyFormatter(totalRemaining)} disponíveis no total`}
          </p>
        </div>
      </div>

      {budgets.length > 0 ? (
        <div className="budget-detail-grid">
          {budgets.map((budget) => (
            <div key={budget.id} className="budget-detail-card">
              <div className="budget-detail-header">
                <h3 className="budget-detail-title">{budget.categoryName}</h3>
                <span className={`budget-detail-alert ${budget.status === 'normal' ? '' : budget.status}`}>
                  {budget.percentage >= 100 ? 'Limite excedido' : budget.percentage >= 80 ? 'Acima de 80%' : ''}
                </span>
              </div>
              <div className="budget-detail-stats">
                <div className="budget-detail-stat">
                  <span className="budget-detail-stat-label">Gasto</span>
                  <span className="budget-detail-stat-value expense">{currencyFormatter(budget.spent)}</span>
                </div>
                <div className="budget-detail-stat">
                  <span className="budget-detail-stat-label">Limite</span>
                  <span className="budget-detail-stat-value">{currencyFormatter(budget.limit)}</span>
                </div>
              </div>
              <div className="budget-detail-progress">
                <div className="progress">
                  <div
                    className={`progress-fill ${budget.status}`}
                    style={{ width: `${Math.min(budget.percentage, 100)}%` }}
                  ></div>
                </div>
              </div>
              <p className={`budget-detail-remaining ${budget.status}`}>
                {budget.percentage >= 100
                  ? `${currencyFormatter(budget.spent - budget.limit)} acima do limite`
                  : `${currencyFormatter(budget.remaining)} disponíveis`}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <Wallet size={28} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">Nenhum orçamento definido</h3>
          <p className="empty-state-description">
            Crie orçamentos na página de Orçamentos para acompanhar seus gastos por categoria.
          </p>
        </div>
      )}
    </>
  )
}

export default BudgetProgress