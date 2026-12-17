import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'

const ValueVisibilityContext = createContext(null)

const STORAGE_KEY = 'monevo_hide_values'

export function useValueVisibility() {
  const context = useContext(ValueVisibilityContext)
  if (!context) {
    throw new Error('useValueVisibility deve ser usado dentro de ValueVisibilityProvider')
  }
  return context
}

export function ValueVisibilityProvider({ children }) {
  const [hideValues, setHideValues] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      return stored === 'true'
    } catch {
      return false
    }
  })

  // Persist preference to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(hideValues))
    } catch {
      // Ignore storage errors
    }
  }, [hideValues])

  const toggleHideValues = useCallback(() => {
    setHideValues(prev => !prev)
  }, [])

  const value = useMemo(() => ({
    hideValues,
    toggleHideValues,
    setHideValues
  }), [hideValues, toggleHideValues])

  return (
    <ValueVisibilityContext.Provider value={value}>
      {children}
    </ValueVisibilityContext.Provider>
  )
}

/**
 * Helper to format values conditionally based on hideValues state
 * @param {string} formattedValue - Already formatted currency string (e.g., "R$ 1.234,56")
 * @param {boolean} hideValues - Whether to hide values
 * @returns {string} Hidden or visible value
 */
export function maskValue(formattedValue, hideValues) {
  if (!hideValues) return formattedValue
  
  // Preserve the currency symbol and format, replace digits with bullets
  return formattedValue.replace(/[\d.,]/g, '•')
}

/**
 * Hook to get masked value for a numeric amount
 * @param {number} amount - Raw amount
 * @param {Function} formatter - Formatting function (e.g., formatCurrency)
 * @returns {string} Formatted and potentially masked value
 */
export function useMaskedValue(amount, formatter) {
  const { hideValues } = useValueVisibility()
  const formatted = formatter(amount)
  return maskValue(formatted, hideValues)
}