export function Card({
  children,
  className = '',
  hover = false,
  padding = 'md',
  ...props
}) {
  const paddingStyles = `card-padding-${padding}`
  const hoverStyles = hover ? 'card-hover' : ''

  return (
    <div
      className={`card ${paddingStyles} ${hoverStyles} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  className = ''
}) {
  return (
    <div className={`card-header ${className}`.trim()}>
      <div>
        {title && <h3 className="card-title">{title}</h3>}
        {subtitle && <p className="card-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function CardContent({ children, className = '' }) {
  return (
    <div className={`card-content ${className}`.trim()}>
      {children}
    </div>
  )
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`card-footer ${className}`.trim()}>
      {children}
    </div>
  )
}