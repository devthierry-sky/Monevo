import '../App.css'
import transactions from '../data/transactions'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

function Transactions() {
  const totalIncome = transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const totalExpense = transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const totalInvestment = transactions
    .filter((transaction) => transaction.type === 'investment')
    .reduce((total, transaction) => total + transaction.amount, 0)
  return (
    <main className="main-content">
      <header className="transactions-page-header">
        <div>
          <h1>Movimentações</h1>
          <p>Gerencie suas receitas, despesas e investimentos.</p>
        </div>

        <button className="primary-button">
          Nova movimentação
        </button>
      </header>
      <section className='transactions-summary'>
        <div className='transaction-card income'>
          <h3>Toltal de receitas</h3>
          <p>{currencyFormatter.format(totalIncome)}</p>
        </div>
        <div className="transactions-card expense">
          <h3>Total de despesas</h3>
           <p>{currencyFormatter.format(totalExpense)}</p>
        </div>
        <div className="transactions-card investment">
          <h3>Total investido</h3>
          <p>{currencyFormatter.format(totalInvestment)}</p>
        </div>
      </section>
      <section className="transactions-container">
        <h2>Histórico de movimentações</h2>

        <p>Suas movimentações aparecerão aqui.</p>
      </section>
    </main>
  )
}

export default Transactions
