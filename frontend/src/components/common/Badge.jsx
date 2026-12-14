export function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  ...props
}) {
  const variantStyles = `badge-${variant}`
  const sizeStyles = `badge-${size}`

  return (
    <span
      className={`badge ${variantStyles} ${sizeStyles} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ status, className = '' }) {
  const statusConfig = {
    paid: { label: 'Pago', variant: 'success' },
    pending: { label: 'Pendente', variant: 'warning' },
    overdue: { label: 'Atrasado', variant: 'danger' },
    completed: { label: 'Concluído', variant: 'success' },
    active: { label: 'Ativo', variant: 'info' },
    inactive: { label: 'Inativo', variant: 'default' }
  }

  const config = statusConfig[status] || { label: status, variant: 'default' }

  return <Badge variant={config.variant} className={className}>{config.label}</Badge>
}

export function TypeBadge({ type, className = '' }) {
  const typeConfig = {
    income: { label: 'Receita', variant: 'success' },
    expense: { label: 'Despesa', variant: 'danger' },
    investment: { label: 'Investimento', variant: 'info' }
  }

  const config = typeConfig[type] || { label: type, variant: 'default' }

  return <Badge variant={config.variant} className={className}>{config.label}</Badge>
}