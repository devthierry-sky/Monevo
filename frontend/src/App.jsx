import './App.css'
import { useState } from 'react'
import { MainLayout } from './components/layout'
import PageContent from './pages/PageContent'

function App() {
  const [activePage, setActivePage] = useState('dashboard')

  return (
    <MainLayout activePage={activePage} onNavigate={setActivePage}>
      <PageContent activePage={activePage} />
    </MainLayout>
  )
}

export default App