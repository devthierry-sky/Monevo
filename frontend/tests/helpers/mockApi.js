export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

/**
 * Substitui o fetch global e registra as chamadas (url, método e body).
 * O handler pode retornar um objeto (JSON 200), um Response ou
 * { error, status, field } para simular falhas da API.
 */
export function installFetchMock(handler) {
  const calls = []

  globalThis.fetch = async (url, options = {}) => {
    const call = {
      url: String(url),
      method: options.method || 'GET',
      body: options.body ? JSON.parse(options.body) : undefined,
      headers: options.headers,
      signal: options.signal
    }
    calls.push(call)

    const result = await handler(call)

    if (result instanceof Response) return result

    if (result && typeof result === 'object' && 'error' in result) {
      const { error, status = 500, ...extra } = result
      return jsonResponse({ error, ...extra }, status)
    }

    return jsonResponse(result ?? null)
  }

  return calls
}
