import { useEffect } from 'react'
import {
  ArrowUpDown,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Settings,
  Tags,
  Target,
  TrendingUp,
  Wallet
} from 'lucide-react'
import { Tooltip } from '../../components/common/Tooltip'
import '../../App.css'

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
  { id: 'transactions', label: 'Movimentações', icon: 'ArrowUpDown' },
  { id: 'budgets', label: 'Orçamentos', icon: 'FileText' },
  { id: 'goals', label: 'Metas', icon: 'Target' },
  { id: 'investments', label: 'Investimentos', icon: 'TrendingUp' },
  { id: 'categories', label: 'Categorias', icon: 'Tags' },
  { id: 'recurring-bills', label: 'Contas recorrentes', icon: 'CalendarClock' },
  { id: 'settings', label: 'Configurações', icon: 'Settings' }
]

const iconComponents = {
  LayoutDashboard,
  ArrowUpDown,
  FileText,
  Target,
  TrendingUp,
  Tags,
  CalendarClock,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wallet
}

export function Sidebar({ activePage, onNavigate, collapsed = false, onToggleCollapse, mobileOpen = false }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !collapsed) {
        onToggleCollapse?.(true)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [collapsed, onToggleCollapse])

  return (
    <aside
      className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
      aria-label="Barra lateral"
    >
      <div className="sidebar-header">
        <h2 className="sidebar-logo">
          <span className="sidebar-logo-icon" aria-hidden="true">
            <Wallet size={18} strokeWidth={2} />
          </span>
          {!collapsed && <span className="sidebar-logo-text">Monevo</span>}
        </h2>
        <Tooltip
          content={collapsed ? 'Expandir menu' : 'Recolher menu'}
          position="right"
          disabled={!collapsed}
        >
          <button
            className="sidebar-toggle"
            onClick={() => onToggleCollapse?.(!collapsed)}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            aria-expanded={!collapsed}
          >
            {collapsed
              ? <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
              : <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />}
          </button>
        </Tooltip>
      </div>

      <nav className="sidebar-nav" aria-label="Menu principal">
        <ul>
          {menuItems.map((item) => {
            const IconComponent = iconComponents[item.icon]
            const isActive = activePage === item.id
            return (
              <li key={item.id}>
                <Tooltip
                  content={item.label}
                  position="right"
                  disabled={!collapsed}
                >
                  <button
                    type="button"
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => onNavigate(item.id)}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="sidebar-item-icon" aria-hidden="true">
                      <IconComponent size={20} strokeWidth={2} />
                    </span>
                    {!collapsed && <span className="sidebar-item-label">{item.label}</span>}
                  </button>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar-footer">
        {!collapsed && (
          <div className="sidebar-version">
            <span>v1.0.0</span>
          </div>
        )}
      </div>
    </aside>
  )
}

export default Sidebar
