import './App.css'
import { useState } from 'react'
import { MainLayout } from './components/layout'
import { FeedbackProvider } from './components/common'
import { ValueVisibilityProvider } from './context/ValueVisibilityContext'
import PageContent from './pages/PageContent'

function App() {
  const [activePage, setActivePage] = useState('dashboard')

  return (
    <FeedbackProvider>
      <ValueVisibilityProvider>
        <MainLayout activePage={activePage} onNavigate={setActivePage}>
          <PageContent activePage={activePage} onNavigate={setActivePage} />
        </MainLayout>
      </ValueVisibilityProvider>
    </FeedbackProvider>
  )
}

export default App
