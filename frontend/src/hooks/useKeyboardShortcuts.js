import { useEffect, useCallback, useRef } from 'react'
import { useValueVisibility } from '../context/ValueVisibilityContext'

/**
 * Global keyboard shortcuts hook
 * Provides common shortcuts across the application
 */
export function useKeyboardShortcuts({ onNewTransaction, onSearch, onToggleHelp } = {}) {
  const { toggleHideValues } = useValueVisibility()

  // Use refs to always access the latest callbacks without recreating the event listener
  const onNewTransactionRef = useRef()
  const onSearchRef = useRef()
  const onToggleHelpRef = useRef()
  const toggleHideValuesRef = useRef()

  // Update refs in an effect to avoid accessing refs during render
  useEffect(() => {
    onNewTransactionRef.current = onNewTransaction
    onSearchRef.current = onSearch
    onToggleHelpRef.current = onToggleHelp
    toggleHideValuesRef.current = toggleHideValues
  }, [onNewTransaction, onSearch, onToggleHelp, toggleHideValues])

  const handleKeyDown = useCallback((event) => {
    // Don't trigger shortcuts when typing in input fields
    const target = event.target
    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable
    if (isInput) return

    // Ctrl/Cmd + K: Open search (global)
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      event.preventDefault()
      onSearchRef.current?.()
      return
    }

    // N: New transaction (when not in input)
    if (event.key === 'n' || event.key === 'N') {
      event.preventDefault()
      onNewTransactionRef.current?.()
      return
    }

    // H: Toggle value visibility (h for hide)
    if (event.key === 'h' || event.key === 'H') {
      event.preventDefault()
      toggleHideValuesRef.current?.()
      return
    }

    // ?: Show help modal
    if (event.key === '?' && event.shiftKey) {
      event.preventDefault()
      onToggleHelpRef.current?.()
      return
    }

    // Escape: Close modals (handled by Modal component)
    // But we can also use it to close dropdowns, etc.
    if (event.key === 'Escape') {
      // Close any open dropdowns
      document.querySelectorAll('[aria-expanded="true"]').forEach(el => {
        el.setAttribute('aria-expanded', 'false')
      })
    }
  }, [])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])
}

/**
 * Shortcut definitions for the help modal
 */
export const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], description: 'Abrir busca global' },
  { keys: ['N'], description: 'Nova movimentação' },
  { keys: ['H'], description: 'Ocultar/Mostrar valores' },
  { keys: ['Shift', '?'], description: 'Exibir atalhos de teclado' },
  { keys: ['Esc'], description: 'Fechar modais e menus' },
]

/**
 * Format shortcut keys for display
 */
export function formatShortcut(keys) {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
  return keys.map(k => {
    if (k === 'Ctrl') return isMac ? '⌘' : 'Ctrl'
    if (k === 'Shift') return isMac ? '⇧' : 'Shift'
    if (k === 'Meta') return isMac ? '⌘' : 'Win'
    return k
  }).join(isMac ? '' : ' + ')
}