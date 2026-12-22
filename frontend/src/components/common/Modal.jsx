import { useEffect, useId, useRef } from 'react'
import { AlertTriangle, Info, X } from 'lucide-react'
import { IconButton } from './Button'

// Pilha de modais abertos: Escape fecha apenas o mais recente.
const openModals = []

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnOverlayClick = true,
  role = 'dialog',
  ariaDescribedBy,
  initialFocusRef,
  className = ''
}) {
  const modalRef = useRef(null)
  const previousActiveElement = useRef(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()

  // Keep the callback fresh without re-running the open/close effect on every
  // parent render. Re-running it used to steal focus from the active input.
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) return

    const token = Symbol('modal')
    openModals.push(token)
    previousActiveElement.current = document.activeElement
    document.body.style.overflow = 'hidden'
    const focusTarget = initialFocusRef?.current || modalRef.current
    focusTarget?.focus()

    const trapFocus = (event) => {
      const focusableElements = modalRef.current?.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      if (!focusableElements?.length) return

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (openModals[openModals.length - 1] === token) {
          onCloseRef.current?.()
        }
      }
      if (event.key === 'Tab') {
        trapFocus(event)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      const index = openModals.indexOf(token)
      if (index !== -1) openModals.splice(index, 1)
      if (openModals.length === 0) document.body.style.overflow = ''
      previousActiveElement.current?.focus()
    }
  }, [isOpen, initialFocusRef])

  if (!isOpen) return null

  return (
    <div
      className="modal-overlay"
      onClick={closeOnOverlayClick ? onClose : undefined}
      role="presentation"
    >
      <div
        ref={modalRef}
        className={`modal modal-${size} ${className}`.trim()}
        onClick={e => e.stopPropagation()}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={ariaDescribedBy}
        tabIndex="-1"
      >
        <div className="modal-header">
          <h2 id={titleId} className="modal-title">{title}</h2>
          {showCloseButton && (
            <IconButton
              variant="ghost"
              size="sm"
              onClick={onClose}
              aria-label="Fechar modal"
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          )}
        </div>
        <div className="modal-content">
          {children}
        </div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  warning,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  variant = 'danger',
  loading = false,
  icon,
  showCancel = true,
  role = 'alertdialog'
}) {
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)
  const descriptionId = useId()
  const Icon = icon || (variant === 'danger' ? AlertTriangle : Info)
  const buttonVariant = ['danger', 'primary', 'success'].includes(variant)
    ? variant
    : 'primary'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      showCloseButton={false}
      closeOnOverlayClick={!loading}
      role={role}
      ariaDescribedBy={descriptionId}
      initialFocusRef={showCancel ? cancelRef : confirmRef}
      className="confirm-dialog"
    >
      <div className="confirm-body">
        <span className={`confirm-icon confirm-icon-${variant}`} aria-hidden="true">
          <Icon size={22} strokeWidth={2} />
        </span>
        <div className="confirm-copy">
          <p id={descriptionId} className="confirm-message">{message}</p>
          {warning && <p className="confirm-warning">{warning}</p>}
        </div>
      </div>
      <div className="confirm-actions">
        {showCancel && (
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </button>
        )}
        <button
          ref={confirmRef}
          type="button"
          className={`btn btn-${buttonVariant}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Processando...' : confirmText}
        </button>
      </div>
    </Modal>
  )
}
