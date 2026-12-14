import { useState, useEffect } from 'react'
import { Sidebar } from './Sidebar'
import { Menu } from 'lucide-react'
import '../../App.css'

export function MainLayout({ children, activePage, onNavigate }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  // Close mobile sidebar on resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileSidebarOpen(false)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const sidebarWidth = sidebarCollapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)'

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={(page) => {
          onNavigate(page)
          setMobileSidebarOpen(false)
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={setSidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
      />
      
      <button
        className="mobile-menu-toggle"
        onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        aria-label={mobileSidebarOpen ? 'Fechar menu' : 'Abrir menu'}
        aria-expanded={mobileSidebarOpen}
      >
        <Menu size={24} />
      </button>

      <div className="main-wrapper" style={{ marginLeft: mobileSidebarOpen ? '0' : sidebarWidth }}>
        <main className="main-content">
          {children}
        </main>
      </div>
      
      {mobileSidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  )
}

export default MainLayout