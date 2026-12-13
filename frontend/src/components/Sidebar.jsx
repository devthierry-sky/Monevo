function Sidebar({ activePage, onNavigate }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'transactions', label: 'Movimentações' },
    { id: 'budgets', label: 'Orçamentos' },
    { id: 'goals', label: 'Metas' },
    { id: 'investments', label: 'Investimentos' },
    { id: 'categories', label: 'Categorias' },
    { id: 'settings', label: 'Configurações' }
  ]

  return (
    <aside className="sidebar">
      <h2>Monevo</h2>

      <nav>
        <ul>
          {menuItems.map((item) => (
            <li
              key={item.id}
              className={activePage === item.id ? 'active' : ''}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

export default Sidebar