import { useState, useEffect } from 'react'
import {
  buildBackup,
  clearLegacyData,
  hasLegacyData,
  importBackup,
  migrateLocalData,
  previewBackupImport,
  previewLocalMigration,
  readMigrationStatus,
  resetServerData
} from '../../services/backupService'
import { readPreferences, savePreferences } from '../../services/preferences'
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

const ENTITY_LABELS = {
  categories: 'Categorias',
  investments: 'Investimentos',
  recurringBills: 'Contas recorrentes',
  recurringBillOccurrences: 'Ocorrências recorrentes',
  transactions: 'Movimentações',
  budgets: 'Orçamentos',
  goals: 'Metas'
}

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function EntityCounts({ counts }) {
  return (
    <ul className="migration-counts" style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.8 }}>
      {Object.entries(ENTITY_LABELS).map(([entity, label]) => (
        <li key={entity}>
          {label}: <strong>{counts?.[entity] ?? 0}</strong>
        </li>
      ))}
    </ul>
  )
}

function IssueList({ issues = [] }) {
  if (issues.length === 0) return null

  return (
    <div style={{ marginTop: '12px' }}>
      {issues.map((issue, index) => (
        <p
          key={`${issue.entity}-${issue.id ?? 'geral'}-${index}`}
          className={issue.level === 'error' ? 'form-error' : 'form-hint'}
          role={issue.level === 'error' ? 'alert' : 'status'}
        >
          [{ENTITY_LABELS[issue.entity] || issue.entity}]
          {issue.id ? ` ${issue.id}:` : ''} {issue.message}
        </p>
      ))}
    </div>
  )
}

function ImportReport({ report }) {
  if (!report) return null

  return (
    <div style={{ marginTop: '16px' }}>
      <h4 style={{ marginBottom: '8px' }}>Resultado no servidor</h4>
      <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.8 }}>
        {Object.entries(ENTITY_LABELS).map(([entity, label]) => {
          const item = report[entity]
          if (!item) return null
          const parts = [
            item.created ? `${item.created} criado(s)` : null,
            item.reused ? `${item.reused} reutilizado(s)` : null,
            item.skipped ? `${item.skipped} já existente(s)` : null
          ].filter(Boolean)
          return <li key={entity}>{label}: {parts.join(', ') || 'sem registros'}</li>
        })}
      </ul>
      {Array.isArray(report.warnings) && report.warnings.length > 0 && (
        <details style={{ marginTop: '12px' }}>
          <summary>{report.warnings.length} aviso(s)</summary>
          {report.warnings.map((warning, index) => (
            <p key={index} className="form-hint">{warning}</p>
          ))}
        </details>
      )}
    </div>
  )
}

function ReconciliationReport({ reconciliation }) {
  if (!reconciliation) return null

  return (
    <div style={{ marginTop: '16px' }}>
      <h4 style={{ marginBottom: '8px' }}>Reconciliação com o servidor</h4>
      <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.8 }}>
        {Object.entries(reconciliation).map(([entity, item]) => (
          <li key={entity} style={{ color: item.missing.length ? 'var(--color-warning)' : undefined }}>
            {ENTITY_LABELS[entity] || entity}: {item.found}/{item.local} encontrados
            {item.missing.length > 0 ? ` (${item.missing.length} não localizado(s))` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Settings() {
  const { confirm, notify } = useFeedback()
  const [monthlyLimit, setMonthlyLimit] = useState(2000)
  const [isDataModalOpen, setIsDataModalOpen] = useState(false)
  const [exportData, setExportData] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  const [migrationPreview, setMigrationPreview] = useState(null)
  const [migrationReport, setMigrationReport] = useState(null)
  const [migrationStatus, setMigrationStatus] = useState(null)
  const [isMigrating, setIsMigrating] = useState(false)
  const [isMigrationModalOpen, setIsMigrationModalOpen] = useState(false)

  const [pendingImport, setPendingImport] = useState(null)
  const [importMode, setImportMode] = useState('merge')
  const [importConfirmation, setImportConfirmation] = useState('')
  const [importError, setImportError] = useState('')
  const [importReport, setImportReport] = useState(null)
  const [isImporting, setIsImporting] = useState(false)

  const loadSettings = () => {
    const settings = readPreferences()
    setMonthlyLimit(Number(settings.monthlyLimit) || 2000)
  }

  useEffect(() => {
    loadSettings()
    setMigrationStatus(readMigrationStatus())
  }, [])

  const saveSettings = () => {
    savePreferences({ monthlyLimit })
    notify('Configurações salvas com sucesso.')
  }

  const handleExportData = async () => {
    setIsExporting(true)
    try {
      const allData = await buildBackup()
      setExportData(JSON.stringify(allData, null, 2))
      setIsDataModalOpen(true)
    } catch (error) {
      notify(error?.message || 'Não foi possível exportar os dados.', { tone: 'error' })
    } finally {
      setIsExporting(false)
    }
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

  const handleImportFile = (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const { backup, preview } = previewBackupImport(e.target.result)
        setPendingImport({ backup, preview, fileName: file.name })
        setImportMode('merge')
        setImportConfirmation('')
        setImportError('')
        setImportReport(null)
      } catch (error) {
        notify(error?.message || 'Arquivo de backup inválido.', { tone: 'error' })
      }
    }
    reader.readAsText(file)
  }

  const handleDownloadCurrentBackup = async () => {
    try {
      const current = await buildBackup()
      downloadJson(current, `monevo-backup-antes-de-restaurar-${new Date().toISOString().slice(0, 10)}.json`)
      notify('Backup atual baixado.')
    } catch (error) {
      notify(error?.message || 'Não foi possível baixar o backup atual.', { tone: 'error' })
    }
  }

  const handleConfirmImport = async () => {
    if (!pendingImport) return

    if (importMode === 'replace' && importConfirmation !== 'SUBSTITUIR') {
      setImportError('Digite SUBSTITUIR para confirmar a restauração.')
      return
    }

    setIsImporting(true)
    setImportError('')

    try {
      const result = await importBackup(pendingImport.backup, {
        mode: importMode,
        confirmation: importConfirmation
      })

      if (!result.imported) {
        setImportError('O backup contém erros de validação. Corrija-os antes de importar.')
        return
      }

      setImportReport(result)
      loadSettings()
      notify(
        importMode === 'replace'
          ? 'Backup restaurado no servidor.'
          : 'Backup mesclado ao servidor.'
      )
    } catch (error) {
      setImportError(error?.message || 'Não foi possível importar o backup.')
    } finally {
      setIsImporting(false)
    }
  }

  const handleResetData = async () => {
    const confirmed = await confirm({
      title: 'Apagar todos os dados do servidor?',
      message: 'Isso apagará TODOS os dados financeiros persistidos no servidor: movimentações, orçamentos, metas, investimentos, categorias e contas recorrentes.',
      warning: 'Esta ação é irreversível. Faça um backup antes. A cópia antiga que existir neste navegador será preservada como segurança.',
      confirmText: 'Apagar todos os dados',
      cancelText: 'Cancelar',
      variant: 'danger'
    })

    if (!confirmed) return

    setIsResetting(true)
    try {
      await resetServerData()
      notify('Todos os dados financeiros do servidor foram apagados.', {
        tone: 'info',
        duration: 5000
      })
    } catch (error) {
      notify(error?.message || 'Não foi possível apagar os dados.', { tone: 'error' })
    } finally {
      setIsResetting(false)
    }
  }

  const handleOpenMigration = () => {
    setMigrationPreview(previewLocalMigration())
    setMigrationReport(null)
    setIsMigrationModalOpen(true)
  }

  const handleMigrate = async () => {
    if (migrationPreview?.hasErrors || isMigrating) return

    const confirmed = await confirm({
      title: 'Migrar dados locais para o servidor?',
      message: 'Os registros encontrados neste navegador serão enviados ao servidor. A importação pode ser repetida sem duplicar dados.',
      warning: 'A cópia local NÃO será apagada. Você poderá removê-la depois, após conferir a reconciliação.',
      confirmText: 'Migrar dados',
      variant: 'primary'
    })

    if (!confirmed) return

    setIsMigrating(true)
    try {
      const result = await migrateLocalData()
      setMigrationReport(result)
      setMigrationStatus(readMigrationStatus())
      notify(
        result.imported
          ? 'Migração concluída. Confira a reconciliação.'
          : result.empty
            ? 'Não há dados locais para migrar.'
            : 'A migração não foi executada: corrija os erros indicados.',
        { tone: result.imported ? 'success' : 'info' }
      )
    } catch (error) {
      notify(error?.message || 'Não foi possível migrar os dados locais.', { tone: 'error' })
    } finally {
      setIsMigrating(false)
    }
  }

  const handleClearLegacyData = async () => {
    const confirmed = await confirm({
      title: 'Remover a cópia local?',
      message: 'Os dados financeiros guardados neste navegador serão removidos. O servidor não é afetado.',
      warning: 'Faça isso apenas depois de conferir que a migração foi reconciliada. Esta ação não pode ser desfeita.',
      confirmText: 'Remover cópia local',
      variant: 'danger'
    })

    if (!confirmed) return

    clearLegacyData()
    setMigrationStatus(null)
    setMigrationPreview(null)
    notify('Cópia local removida. O servidor segue como fonte dos dados.', { tone: 'info' })
  }

  const legacyDataExists = hasLegacyData()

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
            <p className="form-hint" style={{ marginTop: 0 }}>
              Esta é uma preferência local deste navegador. Ela pré-preenche o limite ao criar um novo orçamento.
            </p>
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
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="section">
        <Card>
          <div className="card-header">
            <h3 className="card-title">Dados do servidor</h3>
          </div>
          <CardContent>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <p style={{ color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    Faça backup de todos os seus dados do servidor em um arquivo JSON (as preferências locais também são incluídas).
                  </p>
                </div>
                <Button variant="secondary" onClick={handleExportData} loading={isExporting}>
                  Exportar dados
                </Button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', paddingTop: '16px', borderTop: '1px solid var(--color-border-primary)' }}>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <p style={{ color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    Importe um backup anterior. Você escolhe entre mesclar (recomendado) ou substituir todos os dados do servidor.
                  </p>
                </div>
                <div>
                  <Button
                    variant="secondary"
                    onClick={() => document.getElementById('import-file')?.click()}
                  >
                    Importar dados
                  </Button>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportFile}
                    style={{ display: 'none' }}
                    id="import-file"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="section">
        <Card>
          <div className="card-header">
            <h3 className="card-title">Migração dos dados do navegador</h3>
          </div>
          <CardContent>
            {legacyDataExists ? (
              <>
                <p style={{ color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
                  Existem dados financeiros guardados no <code>localStorage</code> deste navegador.
                  Eles serão importados para o servidor PostgreSQL sem apagar a cópia local.
                </p>
                {migrationStatus?.migratedAt && (
                  <p className="form-hint">
                    Última migração: {new Date(migrationStatus.migratedAt).toLocaleString('pt-BR')}
                  </p>
                )}
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <Button variant="primary" onClick={handleOpenMigration}>
                    Revisar e migrar
                  </Button>
                  <Button variant="ghost" onClick={handleClearLegacyData}>
                    Remover cópia local
                  </Button>
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--color-text-secondary)', margin: 0 }}>
                Nenhum dado financeiro local encontrado. O servidor é a fonte dos dados desta aplicação.
              </p>
            )}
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
                  Remove permanentemente do servidor todas as movimentações, orçamentos, metas, investimentos, categorias e contas recorrentes.
                </p>
              </div>
              <Button variant="danger" onClick={handleResetData} loading={isResetting}>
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

      <Modal
        isOpen={Boolean(pendingImport)}
        onClose={() => { if (!isImporting) setPendingImport(null) }}
        title="Importar backup"
        size="md"
        closeOnOverlayClick={!isImporting}
      >
        {pendingImport && (
          <div>
            <p style={{ color: 'var(--color-text-secondary)' }}>
              Arquivo <strong>{pendingImport.fileName}</strong>
            </p>
            <EntityCounts counts={pendingImport.preview.counts} />
            <IssueList issues={pendingImport.preview.issues} />

            {!importReport ? (
              <>
                <Select
                  label="Modo de importação"
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value)}
                  options={[
                    { value: 'merge', label: 'Mesclar (recomendado, idempotente)' },
                    { value: 'replace', label: 'Substituir todos os dados do servidor' }
                  ]}
                />

                {importMode === 'replace' && (
                  <>
                    <p className="form-error" role="alert">
                      A restauração substitui todos os dados atuais do servidor. Baixe um backup antes.
                    </p>
                    <Input
                      label="Digite SUBSTITUIR para confirmar"
                      value={importConfirmation}
                      onChange={(e) => setImportConfirmation(e.target.value)}
                      placeholder="SUBSTITUIR"
                    />
                    <Button variant="secondary" onClick={handleDownloadCurrentBackup}>
                      Baixar backup atual
                    </Button>
                  </>
                )}

                {importError && <p className="form-error" role="alert">{importError}</p>}

                <div className="card-footer">
                  <Button
                    variant="secondary"
                    onClick={() => setPendingImport(null)}
                    disabled={isImporting}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant={importMode === 'replace' ? 'danger' : 'primary'}
                    onClick={handleConfirmImport}
                    loading={isImporting}
                    disabled={pendingImport.preview.hasErrors}
                  >
                    {importMode === 'replace' ? 'Restaurar backup' : 'Importar e mesclar'}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <ImportReport report={importReport.report} />
                <div className="card-footer">
                  <Button variant="primary" onClick={() => setPendingImport(null)}>
                    Concluir
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={isMigrationModalOpen}
        onClose={() => { if (!isMigrating) setIsMigrationModalOpen(false) }}
        title="Migrar dados locais"
        size="md"
        closeOnOverlayClick={!isMigrating}
      >
        {migrationPreview && (
          <div>
            <p style={{ color: 'var(--color-text-secondary)' }}>
              Registros encontrados neste navegador:
            </p>
            <EntityCounts counts={migrationPreview.counts} />
            <IssueList issues={migrationPreview.issues} />

            {migrationReport?.imported && (
              <>
                <ImportReport report={migrationReport.report} />
                <ReconciliationReport reconciliation={migrationReport.reconciliation} />
                {migrationReport.reconciliationError && (
                  <p className="form-error" role="alert">
                    Importação concluída, mas a reconciliação falhou: {migrationReport.reconciliationError}.
                    Executar a migração novamente é seguro (idempotente).
                  </p>
                )}
                <p className="form-hint">
                  A cópia local foi mantida. Remova-a apenas depois de conferir a reconciliação.
                </p>
              </>
            )}

            {migrationStatus?.migratedAt && !migrationReport && (
              <p className="form-hint">
                Última migração registrada: {new Date(migrationStatus.migratedAt).toLocaleString('pt-BR')}.
                Executar novamente não duplica dados.
              </p>
            )}

            <div className="card-footer">
              <Button
                variant="secondary"
                onClick={() => setIsMigrationModalOpen(false)}
                disabled={isMigrating}
              >
                Fechar
              </Button>
              <Button
                variant="primary"
                onClick={handleMigrate}
                loading={isMigrating}
                disabled={migrationPreview.hasErrors}
              >
                Migrar para o servidor
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Settings
