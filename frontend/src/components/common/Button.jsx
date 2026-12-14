export function Button({
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  onClick,
  type = 'button',
  className = '',
  ...props
}) {
  const baseStyles = 'btn'
  const variantStyles = `btn-${variant}`
  const sizeStyles = `btn-${size}`
  const stateStyles = disabled || loading ? 'btn-disabled' : ''

  return (
    <button
      type={type}
      className={`${baseStyles} ${variantStyles} ${sizeStyles} ${stateStyles} ${className}`.trim()}
      disabled={disabled || loading}
      onClick={onClick}
      {...props}
    >
      {loading ? (
        <span className="btn-spinner" aria-hidden="true">⏳</span>
      ) : (
        children
      )}
    </button>
  )
}

export function IconButton({
  children,
  variant = 'ghost',
  size = 'md',
  disabled = false,
  onClick,
  className = '',
  'aria-label': ariaLabel,
  ...props
}) {
  return (
    <Button
      variant={variant}
      size={size}
      disabled={disabled}
      onClick={onClick}
      className={`btn-icon ${className}`.trim()}
      aria-label={ariaLabel}
      {...props}
    >
      {children}
    </Button>
  )
}