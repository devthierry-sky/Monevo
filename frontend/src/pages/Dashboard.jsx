import { useEffect, useRef, useState, useMemo } from 'react'
import { dataService } from '../services/dataService'
import { formatCurrency, getCurrentMonthYear } from '../utils/formatters'
import StatCard from '../components/dashboard/StatCard'
import RecurringBills from '../components/recurring-bills/RecurringBills'
import BudgetProgress from '../components/dashboard/BudgetProgress'
import ExpenseChart from '../components/dashboard/ExpenseChart'
import '../App.css'

function Dashboard() {
  const [mesSelecionado, setMesSelecionado] = useState(getCurrentMonthYear())
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [anoVisivel, setAnoVisivel] = useState(
    Number(mesSelecionado.split('-')[0])
  )

  const seletorRef = useRef(null)

  const transactions = dataService.transactions.getAll()
  const budgets = dataService.budgets.getAll()

  const transactionsOfMonth = useMemo(() => {
    return transactions.filter((transaction) => {
      return transaction.date.startsWith(mesSelecionado)
    })
  }, [transactions, mesSelecionado])

  const monthlyIncomes = useMemo(() => {
    return transactionsOfMonth.filter((transaction) => {
      return transaction.type === 'income'
    })
  }, [transactionsOfMonth])

  const monthlyExpenses = useMemo(() => {
    return transactionsOfMonth.filter((transaction) => {
      return transaction.type === 'expense'
    })
  }, [transactionsOfMonth])

  const monthlyInvestments = useMemo(() => {
    return transactionsOfMonth.filter((transaction) => {
      return transaction.type === 'investment'
    })
  }, [transactionsOfMonth])

  const monthlyTotalIncome = useMemo(() => {
    return monthlyIncomes.reduce((total, transaction) => {
      return total + transaction.amount
    }, 0)
  }, [monthlyIncomes])

  const monthlyTotalExpense = useMemo(() => {
    return monthlyExpenses.reduce((total, transaction) => {
      return total + transaction.amount
    }, 0)
  }, [monthlyExpenses])

  const monthlyTotalInvestment = useMemo(() => {
    return monthlyInvestments.reduce((total, transaction) => {
      return total + transaction.amount
    }, 0)
  }, [monthlyInvestments])

  const totalIncome = useMemo(() => {
    return transactions
      .filter((transaction) => transaction.type === 'income')
      .reduce((total, transaction) => total + transaction.amount, 0)
  }, [transactions])

  const totalExpense = useMemo(() => {
    return transactions
      .filter((transaction) => transaction.type === 'expense')
      .reduce((total, transaction) => total + transaction.amount, 0)
  }, [transactions])

  const balance = totalIncome - totalExpense

  const budgetsOfMonth = useMemo(() => {
    return budgets.filter(b => b.monthYear === mesSelecionado)
  }, [budgets, mesSelecionado])

  const budgetProgress = useMemo(() => {
    return dataService.calculations.getBudgetProgress(budgetsOfMonth, monthlyExpenses)
  }, [budgetsOfMonth, monthlyExpenses])

  const totalBudgetLimit = budgetProgress.reduce((sum, b) => sum + b.limit, 0)
  const totalBudgetSpent = budgetProgress.reduce((sum, b) => sum + b.spent, 0)

  // Calculate reference date for the selected month
  const [refYear, refMonth] = mesSelecionado.split('-').map(Number)
  const referenceDate = new Date(refYear, refMonth - 1, 1)
  const monthEndDate = new Date(refYear, refMonth, 0) // Last day of selected month

  const upcomingBills = dataService.recurringBills.getUpcoming(60, referenceDate)
    .filter(bill => {
      const billDate = new Date(`${bill.dueDate}T00:00:00`)
      return billDate <= monthEndDate
    })

  const stats = [
    {
      id: 'balance',
      title: 'Saldo total',
      value: formatCurrency(balance),
      type: 'balance'
    },
    {
      id: 'income',
      title: 'Receitas do mês',
      value: formatCurrency(monthlyTotalIncome),
      type: 'income'
    },
    {
      id: 'expense',
      title: 'Despesas do mês',
      value: formatCurrency(monthlyTotalExpense),
      type: 'expense'
    },
    {
      id: 'investment',
      title: 'Investimentos do mês',
      value: formatCurrency(monthlyTotalInvestment),
      type: 'investment'
    }
  ]

  const meses = [
    'Janeiro', 'Fevereiro', 'Março',
    'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro',
    'Outubro', 'Novembro', 'Dezembro'
  ]

  useEffect(() => {
    if (!seletorAberto) return

    function handleClickOutside(event) {
      if (
        seletorRef.current &&
        !seletorRef.current.contains(event.target)
      ) {
        setSeletorAberto(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [seletorAberto])

  return (
    <main className="main-content">
      <div className="page-container">

        <header className="dashboard-header">
          <div className="dashboard-header-content">
            <h1 className="dashboard-header-title">Dashboard</h1>
            <p className="dashboard-header-subtitle">Acompanhe sua saúde financeira</p>
          </div>
          <div className="dashboard-header-actions">
            <button className="btn btn-secondary btn-md">
              Extrato
            </button>
            <button className="btn btn-primary btn-md">
              Nova movimentação
            </button>
          </div>
        </header>

        <section className="dashboard-filters">
          <div className="dashboard-filters-content">
            <p className="dashboard-filters-label">{meses[Number(mesSelecionado.split('-')[1]) - 1]} de {mesSelecionado.split('-')[0]}</p>
            <p className="dashboard-filters-description">Selecione o período para visualizar os dados</p>
          </div>

          <div className="month-selector" ref={seletorRef} aria-expanded={seletorAberto}>
            <button
              className="month-selector-button"
              onClick={() => {
                if (!seletorAberto) {
                  setAnoVisivel(Number(mesSelecionado.split('-')[0]))
                }
                setSeletorAberto(!seletorAberto)
              }}
              aria-haspopup="true"
              aria-expanded={seletorAberto}
              aria-label="Seletor de mês e ano"
            >
              <span>{meses[Number(mesSelecionado.split('-')[1]) - 1]} de {mesSelecionado.split('-')[0]}</span>
              <span className="month-chevron" aria-hidden="true"></span>
            </button>

            {seletorAberto && (
              <div className="month-dropdown" role="menu">
                <div className="month-dropdown-header">
                  <button
                    onClick={() => setAnoVisivel(anoVisivel - 1)}
                    aria-label="Ano anterior"
                  >
                    ‹
                  </button>

                  <h3 key={anoVisivel} className="year-animation">
                    {anoVisivel}
                  </h3>

                  <button
                    onClick={() => setAnoVisivel(anoVisivel + 1)}
                    aria-label="Próximo ano"
                  >
                    ›
                  </button>
                </div>

                <div className="months-grid" role="listbox" aria-label="Meses">
                  {meses.map((mes, index) => (
                    <button
                      key={mes}
                      role="option"
                      aria-selected={Number(mesSelecionado.split('-')[1]) === index + 1 && Number(mesSelecionado.split('-')[0]) === anoVisivel}
                      className={
                        Number(mesSelecionado.split('-')[1]) === index + 1 &&
                        Number(mesSelecionado.split('-')[0]) === anoVisivel
                          ? 'selected'
                          : ''
                      }
                      onClick={() => {
                        const ano = anoVisivel
                        const numerosMes = String(index + 1).padStart(2, '0')
                        setMesSelecionado(`${ano}-${numerosMes}`)
                        setSeletorAberto(false)
                      }}
                    >
                      {mes.substring(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="cards-container" aria-label="Indicadores financeiros">
          {stats.map((stat) => (
            <StatCard
              key={stat.id}
              title={stat.title}
              value={stat.value}
              type={stat.type}
            />
          ))}
        </section>

        <section className="section" aria-labelledby="budget-title">
          <div className="section-header">
            <h2 id="budget-title" className="section-title">Resumo do orçamento</h2>
          </div>
          <BudgetProgress
            budgets={budgetProgress}
            totalLimit={totalBudgetLimit}
            totalSpent={totalBudgetSpent}
            currencyFormatter={formatCurrency}
          />
        </section>

        <section className="section" aria-labelledby="expenses-title">
          <div className="section-header">
            <h2 id="expenses-title" className="section-title">Distribuição de despesas</h2>
          </div>
          <ExpenseChart
            expenses={monthlyExpenses}
            categories={dataService.categories.getAll()}
            currencyFormatter={formatCurrency}
          />
        </section>

        <section className="section" aria-labelledby="bills-title">
          <RecurringBills
            bills={upcomingBills}
            currencyFormatter={formatCurrency}
          />
        </section>

      </div>
    </main>
  )
}

export default Dashboard