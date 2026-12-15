import './App.css'
import { useState } from 'react'
import { MainLayout } from './components/layout'
import { FeedbackProvider } from './components/common'
import PageContent from './pages/PageContent'

function App() {
  const [activePage, setActivePage] = useState('dashboard')

  return (
    <FeedbackProvider>
      <MainLayout activePage={activePage} onNavigate={setActivePage}>
        <PageContent activePage={activePage} onNavigate={setActivePage} />
      </MainLayout>
    </FeedbackProvider>
  )
}

export default App
