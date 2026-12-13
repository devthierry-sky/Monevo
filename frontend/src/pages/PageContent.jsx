import Dashboard from './Dashboard'
import Transactions from './Transactions'

function PageContent({ activePage }) {
  switch (activePage) {
    case 'dashboard':
      return <Dashboard />

    case 'transactions':
      return <Transactions />

    case 'budgets':
      return <h2>Orçamentos</h2>

    case 'goals':
      return <h2>Metas</h2>

    case 'investments':
      return <h2>Investimentos</h2>

    case 'categories':
      return <h2>Categorias</h2>

    case 'settings':
      return <h2>Configurações</h2>

    default:
      return <h2>Dashboard</h2>
  }
}

export default PageContent
