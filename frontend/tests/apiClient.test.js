import { test } from 'node:test'
import assert from 'node:assert/strict'

const { apiClient, ApiError } = await import('../src/services/api/apiClient.js')

function withFetch(implementation, run) {
  const original = globalThis.fetch
  globalThis.fetch = implementation
  return Promise.resolve()
    .then(run)
    .finally(() => { globalThis.fetch = original })
}

test('cancelamento do chamador é propagado e não vira erro de conexão', async () => {
  await withFetch(
    (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      })
    }),
    async () => {
      const controller = new AbortController()
      const promise = apiClient.get('/transactions', { signal: controller.signal })
      controller.abort()
      await assert.rejects(promise, error => error.name === 'AbortError')
    }
  )
})

test('timeout produz mensagem amigável', async () => {
  await withFetch(
    (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      })
    }),
    async () => {
      await assert.rejects(
        apiClient.get('/transactions', { timeoutMs: 25 }),
        error => error instanceof ApiError && /demorou demais/.test(error.message)
      )
    }
  )
})

test('falha de rede produz mensagem de conexão', async () => {
  await withFetch(
    async () => { throw new TypeError('fetch failed') },
    async () => {
      await assert.rejects(
        apiClient.get('/transactions'),
        error => error instanceof ApiError && /conectar ao servidor/.test(error.message)
      )
    }
  )
})
