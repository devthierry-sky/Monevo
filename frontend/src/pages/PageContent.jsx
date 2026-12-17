import Dashboard from './Dashboard'
import Transactions from './Transactions'
import Budgets from './budgets/Budgets'
import Goals from './goals/Goals'
import Investments from './investments/Investments'
import Categories from './categories/Categories'
import Settings from './settings/Settings'
import RecurringBills from './recurring-bills/RecurringBillsPage'

function PageContent({ activePage, onNavigate }) {
  switch (activePage) {
    case 'dashboard':
      return <Dashboard onNavigate={onNavigate} />

    case 'transactions':
      return <Transactions onNavigate={onNavigate} />

    case 'budgets':
      return <Budgets onNavigate={onNavigate} />

    case 'goals':
      return <Goals />

    case 'investments':
      return <Investments onNavigate={onNavigate} />

    case 'categories':
      return <Categories />

    case 'recurring-bills':
      return <RecurringBills />

    case 'settings':
      return <Settings />

    default:
      return <Dashboard onNavigate={onNavigate} />
  }
}

export default PageContent
