import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Carrega dados assíncronos com AbortController: respostas antigas são
 * canceladas quando as dependências mudam ou o componente desmonta.
 */
export function useAsyncData(loader, deps = [], options = {}) {
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const resetOnLoadRef = useRef(options.resetOnLoad)
  resetOnLoadRef.current = options.resetOnLoad

  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    setState(prev => ({
      data: resetOnLoadRef.current ? null : prev.data,
      loading: true,
      error: null
    }))

    Promise.resolve()
      .then(() => loaderRef.current({ signal: controller.signal }))
      .then(data => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch(error => {
        if (!active || error?.name === 'AbortError') return
        setState(prev => ({ data: prev.data, loading: false, error }))
      })

    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const reload = useCallback(() => setVersion(value => value + 1), [])

  return {
    ...state,
    reload,
    setData: data => setState(prev => ({ ...prev, data }))
  }
}

export default useAsyncData
