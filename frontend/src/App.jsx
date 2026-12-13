
import './App.css'
import { useState } from 'react'
import Sidebar from './components/Sidebar'
import PageContent from './pages/PageContent'

function App() {
  const [activePage, setActivePage] = useState('dashboard')

  const pageTitles = {
    dashboard: 'Dashboard',
    transactions: 'Movimentações',
    budgets: 'Orçamentos',
    goals: 'Metas',
    investments: 'Investimentos',
    categories: 'Categorias',
    settings: 'Configurações'
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <PageContent activePage={activePage} />
    </div>
  )
}

export default App
