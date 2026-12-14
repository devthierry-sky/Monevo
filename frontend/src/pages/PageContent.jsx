import Dashboard from './Dashboard'
import Transactions from './Transactions'
import Budgets from './budgets/Budgets'
import Goals from './goals/Goals'
import Investments from './investments/Investments'
import Categories from './categories/Categories'
import Settings from './settings/Settings'
import RecurringBills from './recurring-bills/RecurringBillsPage'

function PageContent({ activePage }) {
  switch (activePage) {
    case 'dashboard':
      return <Dashboard />

    case 'transactions':
      return <Transactions />

    case 'budgets':
      return <Budgets />

    case 'goals':
      return <Goals />

    case 'investments':
      return <Investments />

    case 'categories':
      return <Categories />

    case 'recurring-bills':
      return <RecurringBills />

    case 'settings':
      return <Settings />

    default:
      return <Dashboard />
  }
}

export default PageContent