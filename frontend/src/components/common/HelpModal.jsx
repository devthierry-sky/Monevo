import { useEffect, useRef } from 'react'
import { Keyboard } from 'lucide-react'
import { Modal } from './Modal'
import { SHORTCUTS, formatShortcut } from '../../hooks/useKeyboardShortcuts'
import './HelpModal.css'

export function HelpModal({ isOpen, onClose }) {
  const modalRef = useRef(null)
  const previousActiveElement = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    previousActiveElement.current = document.activeElement
    document.body.style.overflow = 'hidden'
    modalRef.current?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
      previousActiveElement.current?.focus()
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <Modal
      ref={modalRef}
      isOpen={isOpen}
      onClose={onClose}
      title="Atalhos de Teclado"
      size="sm"
      showCloseButton={true}
      initialFocusRef={modalRef}
      className="help-modal"
    >
      <div className="help-modal-content">
        <div className="help-modal-header">
          <Keyboard size={24} strokeWidth={2} aria-hidden="true" className="help-modal-icon" />
          <h3 className="help-modal-title">Atalhos de Teclado</h3>
        </div>
        <p className="help-modal-description">
          Use estes atalhos para navegar rapidamente pelo Monevo.
        </p>
        <ul className="help-shortcuts-list" role="list">
          {SHORTCUTS.map(({ keys, description }) => (
            <li key={keys.join('-')} className="help-shortcut-item">
              <kbd className="help-shortcut-keys">
                {formatShortcut(keys)}
              </kbd>
              <span className="help-shortcut-description">{description}</span>
            </li>
          ))}
        </ul>
        <div className="help-modal-footer">
          <p className="help-modal-tip">
            Dica: Pressione <kbd>Esc</kbd> para fechar esta janela.
          </p>
        </div>
      </div>
    </Modal>
  )
}