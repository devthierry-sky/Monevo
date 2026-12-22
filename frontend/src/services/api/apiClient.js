const API_URL = (
  import.meta.env?.VITE_API_URL || 'http://localhost:3001/api'
).replace(/\/+$/, '')

const DEFAULT_TIMEOUT_MS = 30000

export class ApiError extends Error {
  constructor(message, { status = 0, details = null, field = null, code = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
    this.field = field
    this.code = code
  }
}

/**
 * Combina o cancelamento do chamador com um timeout, preservando a distinção
 * entre "usuário/navegação cancelou" e "servidor demorou demais".
 */
function createRequestSignal(signal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  let timer = null

  const abortFromCaller = () => controller.abort(signal?.reason)

  if (signal) {
    if (signal.aborted) abortFromCaller()
    else signal.addEventListener('abort', abortFromCaller, { once: true })
  }

  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
  }

  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      if (timer) clearTimeout(timer)
      signal?.removeEventListener('abort', abortFromCaller)
    }
  }
}

async function request(endpoint, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS
  } = options

  const requestSignal = createRequestSignal(signal, timeoutMs)
  let response

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: requestSignal.signal
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (requestSignal.timedOut()) {
        throw new ApiError('A requisição demorou demais. Tente novamente.')
      }
      // Cancelamentos não são falhas de conexão: o chamador decide ignorá-los.
      throw error
    }

    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique se a API está funcionando.'
    )
  } finally {
    requestSignal.cleanup()
  }

  const contentType = response.headers.get('content-type')
  const isJson = contentType?.includes('application/json')
  const data = isJson ? await response.json() : null

  if (!response.ok) {
    const details = data?.details ?? (data?.errors ? { fieldErrors: data.errors } : null)
    const detailMessage = typeof details === 'object' && details
      ? details.fieldErrors
        ? Object.values(details.fieldErrors).flat().filter(Boolean)[0]
        : details.formErrors?.[0]
      : null

    throw new ApiError(
      detailMessage ||
        data?.message ||
        data?.error ||
        `Erro na requisição (${response.status}).`,
      {
        status: response.status,
        details,
        field: data?.field ?? null,
        code: data?.code ?? null
      }
    )
  }

  return data
}

export const apiClient = {
  get: (endpoint, options = {}) =>
    request(endpoint, { ...options, method: 'GET' }),

  post: (endpoint, body, options = {}) =>
    request(endpoint, { ...options, method: 'POST', body }),

  put: (endpoint, body, options = {}) =>
    request(endpoint, { ...options, method: 'PUT', body }),

  patch: (endpoint, body, options = {}) =>
    request(endpoint, { ...options, method: 'PATCH', body }),

  delete: (endpoint, options = {}) =>
    request(endpoint, { ...options, method: 'DELETE' })
}

export { API_URL }
