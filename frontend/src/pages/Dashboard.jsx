import { useEffect, useRef, useState, useMemo } from 'react'
import { CalendarDays, Eye, EyeOff, HelpCircle } from 'lucide-react'
import { dataService } from '../services/dataService'
import { getUpcomingOccurrences } from '../services/recurringOccurrences'
import { formatCurrency, getCurrentMonthYear } from '../utils/formatters'
import StatCard from '../components/dashboard/StatCard'
import RecurringBills from '../components/recurring-bills/RecurringBills'
import BudgetProgress from '../components/dashboard/BudgetProgress'
import ExpenseChart from '../components/dashboard/ExpenseChart'
import { Button, useFeedback, HelpModal, LoadingState, ErrorState } from '../components/common'
import { TransactionFormModal } from '../components/transactions/TransactionFormModal'
import { useValueVisibility, maskValue } from '../context/ValueVisibilityContext'
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts'
import { useAsyncData } from '../hooks/useAsyncData'
import '../App.css'

const MESES = [
  'Janeiro', 'Fevereiro', 'Março',
  'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro',
  'Outubro', 'Novembro', 'Dezembro'
]

const EMPTY_DATA = { transactions: [], budgets: [], categories: [], bills: [] }

function Dashboard({ onNavigate }) {
  const { notify } = useFeedback()
  const { hideValues, toggleHideValues } = useValueVisibility()
  const [mesSelecionado, setMesSelecionado] = useState(getCurrentMonthYear())
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [anoVisivel, setAnoVisivel] = useState(
    Number(mesSelecionado.split('-')[0])
  )
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false)
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  const seletorRef = useRef(null)

  // Global keyboard shortcuts
  useKeyboardShortcuts({
    onNewTransaction: () => setIsTransactionModalOpen(true),
    onSearch: () => {
      // Focus the month selector as a simple search trigger
      seletorRef.current?.querySelector('button')?.focus()
      setSeletorAberto(true)
    },
    onToggleHelp: () => setIsHelpOpen(true),
  })

  const { data, loading, error, reload } = useAsyncData(async ({ signal }) => {
    const [transactions, budgets, categories, bills] = await Promise.all([
      dataService.transactions.getAll({ signal }),
      dataService.budgets.getAll({ signal }),
      dataService.categories.getAll({ signal }),
      dataService.recurringBills.getAll({ signal })
    ])
    return { transactions, budgets, categories, bills }
  }, [])

  const transactions = data?.transactions ?? EMPTY_DATA.transactions
  const budgets = data?.budgets ?? EMPTY_DATA.budgets
  const categories = data?.categories ?? EMPTY_DATA.categories
  const bills = data?.bills ?? EMPTY_DATA.bills

  const refreshData = reload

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
    return dataService.calculations.getBudgetProgress(
      budgetsOfMonth,
      monthlyExpenses,
      categories
    )
  }, [budgetsOfMonth, monthlyExpenses, categories])

  const totalBudgetLimit = budgetProgress.reduce((sum, b) => sum + b.limit, 0)
  const totalBudgetSpent = budgetProgress.reduce((sum, b) => sum + b.spent, 0)

  // Calculate reference date for the selected month
  const { referenceDate, monthEndDate } = useMemo(() => {
    const [refYear, refMonth] = mesSelecionado.split('-').map(Number)
    return {
      referenceDate: new Date(refYear, refMonth - 1, 1),
      monthEndDate: new Date(refYear, refMonth, 0) // Last day of selected month
    }
  }, [mesSelecionado])

  const upcomingBills = useMemo(
    () => getUpcomingOccurrences(bills, transactions, 60, referenceDate)
      .filter(bill => {
        const billDate = new Date(`${bill.dueDate}T00:00:00`)
        return billDate <= monthEndDate
      }),
    [bills, transactions, referenceDate, monthEndDate]
  )

  const stats = [
    {
      id: 'balance',
      title: 'Saldo total',
      value: maskValue(formatCurrency(balance), hideValues),
      type: 'balance'
    },
    {
      id: 'income',
      title: 'Receitas do mês',
      value: maskValue(formatCurrency(monthlyTotalIncome), hideValues),
      type: 'income'
    },
    {
      id: 'expense',
      title: 'Despesas do mês',
      value: maskValue(formatCurrency(monthlyTotalExpense), hideValues),
      type: 'expense'
    },
    {
      id: 'investment',
      title: 'Investimentos do mês',
      value: maskValue(formatCurrency(monthlyTotalInvestment), hideValues),
      type: 'investment'
    }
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

  const handleTransactionSaved = (savedTransaction) => {
    refreshData()
    if (savedTransaction?.date) {
      setMesSelecionado(savedTransaction.date.slice(0, 7))
    }
    notify('Movimentação salva com sucesso.')
  }

  const mesAtual = MESES[Number(mesSelecionado.split('-')[1]) - 1]

  return (
    <div className="page-container">
      <header className="dashboard-header">
        <div className="dashboard-header-content">
          <h1 className="dashboard-header-title">Dashboard</h1>
          <p className="dashboard-header-subtitle">Acompanhe sua saúde financeira</p>
        </div>
        <div className="dashboard-header-actions">
          <Button variant="secondary" onClick={() => onNavigate?.('transactions')}>
            Extrato
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleHideValues}
            aria-label={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
            aria-pressed={hideValues}
            title={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
          >
            {hideValues ? <EyeOff size={18} strokeWidth={2} aria-hidden="true" /> : <Eye size={18} strokeWidth={2} aria-hidden="true" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsHelpOpen(true)}
            aria-label="Atalhos de teclado"
            title="Atalhos de teclado (Shift+?)"
          >
            <HelpCircle size={18} strokeWidth={2} aria-hidden="true" />
          </Button>
          <Button variant="primary" onClick={() => setIsTransactionModalOpen(true)}>
            Nova movimentação
          </Button>
        </div>
      </header>

      <div className="dashboard-toolbar" aria-label="Filtro de período">
        <span className="dashboard-toolbar-label">
          <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
          Período
        </span>

        <div className="month-selector month-selector-compact" ref={seletorRef}>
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
            data-seletor-abierto={seletorAberto}
            aria-label={`Seletor de mês e ano. Período atual: ${mesAtual} de ${mesSelecionado.split('-')[0]}`}
          >
            <span>{mesAtual} de {mesSelecionado.split('-')[0]}</span>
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
                {MESES.map((mes, index) => (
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
      </div>

      {error && <ErrorState message={error.message} onRetry={reload} />}
      {!error && loading && !data && <LoadingState />}

      {data && (
        <>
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
              categories={categories}
              currencyFormatter={formatCurrency}
            />
          </section>

          <section className="section" aria-labelledby="bills-title">
            <RecurringBills
              bills={upcomingBills}
              currencyFormatter={formatCurrency}
              onManage={() => onNavigate?.('recurring-bills')}
            />
          </section>
        </>
      )}

      <TransactionFormModal
        key={isTransactionModalOpen ? 'open' : 'closed'}
        isOpen={isTransactionModalOpen}
        onClose={() => setIsTransactionModalOpen(false)}
        onSaved={handleTransactionSaved}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  )
}

export default Dashboard
