import { useState, useEffect } from 'react'
import { dataService } from '../../services/dataService'
import {
  Button,
  Input,
  Select,
  Modal,
  Card,
  CardContent,
  useFeedback
} from '../../components/common'
import '../../App.css'

function Settings() {
  const { confirm, notify } = useFeedback()
  const [monthlyLimit, setMonthlyLimit] = useState(2000)
  const [currency, setCurrency] = useState('BRL')
  const [theme, setTheme] = useState('dark')
  const [notifications, setNotifications] = useState({
    budgetAlerts: true,
    billReminders: true,
    goalDeadlines: true
  })
  const [isDataModalOpen, setIsDataModalOpen] = useState(false)
  const [exportData, setExportData] = useState('')

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = () => {
    const saved = localStorage.getItem('monevo_settings')
    if (saved) {
      const settings = JSON.parse(saved)
      setMonthlyLimit(settings.monthlyLimit || 2000)
      setCurrency(settings.currency || 'BRL')
      setTheme(settings.theme || 'dark')
      setNotifications(settings.notifications || {
        budgetAlerts: true,
        billReminders: true,
        goalDeadlines: true
      })
    }
  }

  const saveSettings = () => {
    const settings = {
      monthlyLimit,
      currency,
      theme,
      notifications
    }
    localStorage.setItem('monevo_settings', JSON.stringify(settings))
    notify('Configurações salvas com sucesso.')
  }

  const handleExportData = () => {
    const allData = {
      transactions: dataService.transactions.getAll(),
      budgets: dataService.budgets.getAll(),
      goals: dataService.goals.getAll(),
      investments: dataService.investments.getAll(),
      categories: dataService.categories.getAll(),
      recurringBills: dataService.recurringBills.getAll(),
      settings: {
        monthlyLimit,
        currency,
        theme,
        notifications
      },
      exportedAt: new Date().toISOString()
    }
    const json = JSON.stringify(allData, null, 2)
    setExportData(json)
    setIsDataModalOpen(true)
  }

  const handleDownloadExport = () => {
    const blob = new Blob([exportData], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `monevo-backup-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportData = (event) => {
    const file = event.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result)
        if (data.transactions) localStorage.setItem('monevo_transactions', JSON.stringify(data.transactions))
        if (data.budgets) localStorage.setItem('monevo_budgets', JSON.stringify(data.budgets))
        if (data.goals) localStorage.setItem('monevo_goals', JSON.stringify(data.goals))
        if (data.investments) localStorage.setItem('monevo_investments', JSON.stringify(data.investments))
        if (data.categories) localStorage.setItem('monevo_categories', JSON.stringify(data.categories))
        if (data.recurringBills) localStorage.setItem('monevo_recurring_bills', JSON.stringify(data.recurringBills))
        if (data.settings) {
          localStorage.setItem('monevo_settings', JSON.stringify(data.settings))
          loadSettings()
        }
        notify('Dados importados com sucesso. A página será recarregada.')
        window.setTimeout(() => window.location.reload(), 900)
      } catch {
        notify('Erro ao importar dados: arquivo inválido.', { tone: 'error' })
      }
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  const handleResetData = async () => {
    const confirmed = await confirm({
      title: 'Apagar todos os dados?',
      message: 'Isso apagará TODOS os seus dados: movimentações, orçamentos, metas, investimentos, categorias e contas recorrentes.',
      warning: 'Esta ação é irreversível. Faça um backup antes de continuar. A página será recarregada sem dados e sem categorias.',
      confirmText: 'Apagar todos os dados',
      cancelText: 'Cancelar',
      variant: 'danger'
    })

    if (!confirmed) return

    localStorage.removeItem('monevo_transactions')
    localStorage.removeItem('monevo_budgets')
    localStorage.removeItem('monevo_goals')
    localStorage.removeItem('monevo_investments')
    localStorage.removeItem('monevo_categories')
    localStorage.removeItem('monevo_recurring_bills')
    notify('Todos os dados foram apagados. A página será recarregada sem dados e sem categorias.', {
      tone: 'info',
      duration: 5000
    })
    window.setTimeout(() => window.location.reload(), 900)
  }

  return (
    <div className="page-container" style={{ maxWidth: '800px' }}>
      <header className="page-header">
        <div className="page-header-content">
          <h1 className="page-header-title">Configurações</h1>
          <p className="page-header-subtitle">Gerencie suas preferências e dados do Monevo</p>
        </div>
      </header>

      <section className="section">
        <Card>
          <div className="card-header">
            <h3 className="card-title">Geral</h3>
          </div>
          <CardContent>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
              <Input
                label="Limite mensal padrão (R$)"
                type="number"
                step="0.01"
                min="0"
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(Number(e.target.value) || 0)}
                placeholder="Ex: 2000.00"
              />
              <Select
                label="Moeda"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={[
                  { value: 'BRL', label: 'Real Brasileiro (BRL)' },
                  { value: 'USD', label: 'Dólar Americano (USD)' },
                  { value: 'EUR', label: 'Euro (EUR)' }
                ]}
              />
              <Select
                label="Tema"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                options={[
                  { value: 'dark', label: 'Escuro (padrão)' },
                  { value: 'light', label: 'Claro' },
                  { value: 'system', label: 'Sistema' }
                ]}
              />
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="section">
        <Card>
          <div className="card-header">
            <h3 className="card-title">Notificações</h3>
          </div>
          <CardContent>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifications.budgetAlerts}
                  onChange={(e) => setNotifications(prev => ({ ...prev, budgetAlerts: e.target.checked }))}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--color-brand-primary)' }}
                />
                <span>Alertas de orçamento (quando atingir 80% do limite)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifications.billReminders}
                  onChange={(e) => setNotifications(prev => ({ ...prev, billReminders: e.target.checked }))}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--color-brand-primary)' }}
                />
                <span>Lembretes de contas recorrentes (15 dias antes)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifications.goalDeadlines}
                  onChange={(e) => setNotifications(prev => ({ ...prev, goalDeadlines: e.target.checked }))}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--color-brand-primary)' }}
                />
                <span>Alertas de prazos de metas</span>
              </label>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="section">
        <Card>
          <div className="card-header">
            <h3 className="card-title">Dados</h3>
          </div>
          <CardContent>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <p style={{ color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    Faça backup de todos os seus dados em um arquivo JSON.
                  </p>
                </div>
                <Button variant="secondary" onClick={handleExportData}>
                  Exportar dados
                </Button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', paddingTop: '16px', borderTop: '1px solid var(--color-border-primary)' }}>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <p style={{ color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    Importe dados de um backup anterior (arquivo JSON).
                  </p>
                </div>
                <label style={{ cursor: 'pointer' }}>
                  <Button variant="secondary">Importar dados</Button>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportData}
                    style={{ display: 'none' }}
                    id="import-file"
                  />
                </label>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="section">
        <Card style={{ borderColor: 'var(--color-danger)' }}>
          <div className="card-header">
            <h3 className="card-title" style={{ color: 'var(--color-danger)' }}>Zona de perigo</h3>
          </div>
          <CardContent>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '250px' }}>
                <p style={{ color: 'var(--color-danger)', marginBottom: '4px', fontWeight: 600 }}>
                  Apagar todos os dados
                </p>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                  Remove permanentemente todas as movimentações, orçamentos, metas, investimentos, categorias e contas recorrentes.
                </p>
              </div>
              <Button variant="danger" onClick={handleResetData}>
                Apagar tudo
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <div className="card-footer" style={{ marginTop: '32px', justifyContent: 'center' }}>
        <Button variant="primary" onClick={saveSettings} style={{ minWidth: '200px' }}>
          Salvar configurações
        </Button>
      </div>

      <Modal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
        title="Exportar dados"
        size="lg"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ color: 'var(--color-text-secondary)' }}>
            Copie o JSON abaixo ou clique em "Baixar arquivo" para salvar um backup.
          </p>
          <textarea
            value={exportData}
            readOnly
            rows={20}
            style={{
              width: '100%',
              padding: '16px',
              background: 'var(--color-bg-primary)',
              border: '1px solid var(--color-border-primary)',
              borderRadius: '8px',
              color: 'var(--color-text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              lineHeight: '1.5'
            }}
          />
          <div className="card-footer">
            <Button variant="secondary" onClick={() => setIsDataModalOpen(false)}>
              Fechar
            </Button>
            <Button variant="primary" onClick={handleDownloadExport}>
              Baixar arquivo JSON
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Settings