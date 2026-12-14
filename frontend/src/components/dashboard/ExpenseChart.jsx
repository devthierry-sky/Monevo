import { useMemo } from 'react'
import { BarChart } from 'lucide-react'
import { Card } from '../common'
import { dataService } from '../../services/dataService'
import '../../App.css'

function ExpenseChart({ expenses, categories, currencyFormatter }) {
  const expensesByCategory = useMemo(() => {
    return dataService.calculations.getExpensesByCategory(expenses, categories)
  }, [expenses, categories])

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)

  const maxValue = Math.max(...expensesByCategory.map(c => c.total), 0)

  if (expensesByCategory.length === 0) {
    return (
      <Card className="expense-chart">
        <div className="expense-chart-header">
          <h3 className="expense-chart-title">Distribuição de despesas</h3>
          <span className="expense-chart-total">{currencyFormatter(0)}</span>
        </div>
        <div className="empty-state" style={{ minHeight: '280px' }}>
          <div className="empty-state-icon" aria-hidden="true">
            <BarChart size={28} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">Nenhuma despesa no período</h3>
          <p className="empty-state-description">
            Adicione despesas na página de Movimentações para ver o gráfico de distribuição.
          </p>
        </div>
      </Card>
    )
  }

  const topCategories = expensesByCategory.slice(0, 8)

  return (
    <Card className="expense-chart">
      <div className="expense-chart-header">
        <h3 className="expense-chart-title">Distribuição de despesas</h3>
        <span className="expense-chart-total">{currencyFormatter(totalExpenses)}</span>
      </div>
      <div className="expense-chart-grid">
        <div className="expense-chart-bars" role="img" aria-label={`Gráfico de barras mostrando distribuição de despesas por categoria. Total: ${currencyFormatter(totalExpenses)}`}>
          {topCategories.map((category, _index) => {
            const percentage = maxValue > 0 ? (category.total / maxValue) * 100 : 0
            const barHeight = Math.max(percentage, 3)
            const categoryPercentage = totalExpenses > 0 ? ((category.total / totalExpenses) * 100).toFixed(1) : 0

            return (
              <div
                key={category.id}
                className="expense-chart-bar"
                style={{ '--bar-height': `${barHeight}%`, '--bar-color': category.color }}
              >
                <div
                  className="expense-chart-bar-column"
                  style={{
                    height: `${barHeight}%`,
                    background: category.color,
                    minHeight: '4px'
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${category.name}: ${currencyFormatter(category.total)} (${categoryPercentage}%)`}
                >
                  <div className="expense-chart-bar-tooltip">
                    {currencyFormatter(category.total)}
                  </div>
                </div>
                <span className="expense-chart-bar-label">
                  {category.name.length > 12 ? category.name.substring(0, 12) + '…' : category.name}
                </span>
              </div>
            )
          })}
        </div>

        <div className="expense-chart-legend" aria-label="Legenda de categorias de despesas">
          {topCategories.map((category, _index) => {
            const categoryPercentage = totalExpenses > 0 ? ((category.total / totalExpenses) * 100).toFixed(1) : 0
            return (
              <div
                key={category.id}
                className="expense-chart-legend-item"
              >
                <div
                  className="expense-chart-legend-color"
                  style={{ background: category.color }}
                />
                <div className="expense-chart-legend-info">
                  <div className="expense-chart-legend-name">
                    <span className="expense-chart-legend-label">{category.name}</span>
                    <span className="expense-chart-legend-percent" style={{ color: category.color }}>
                      {categoryPercentage}%
                    </span>
                  </div>
                  <div className="expense-chart-legend-progress">
                    <div
                      className="expense-chart-legend-progress-fill"
                      style={{
                        width: `${categoryPercentage}%`,
                        background: category.color
                      }}
                    ></div>
                  </div>
                </div>
                <span className="expense-chart-legend-value">
                  {currencyFormatter(category.total)}
                </span>
              </div>
            )
          })}

          {expensesByCategory.length > 8 && (
            <div className="badge badge-default" style={{ textAlign: 'center', marginTop: '4px', padding: '6px 12px' }}>
              +{expensesByCategory.length - 8} categorias adicionais
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export default ExpenseChart