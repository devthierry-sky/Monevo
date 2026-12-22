import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import app from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'
import {
  createRateLimiter,
  requireMaintenanceAccess
} from '../src/middleware/security.js'

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise(resolve => server.close(resolve))
  await prisma.$disconnect()
})

function fakeResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    set(key, value) { this.headers[key] = value; return this },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this }
  }
}

test('manutenção exige header administrativo', async () => {
  const response = await fetch(`${baseUrl}/api/maintenance/export`)
  assert.equal(response.status, 403)
})

test('manutenção com header e origem loopback exporta o snapshot', async () => {
  const response = await fetch(`${baseUrl}/api/maintenance/export`, {
    headers: { 'X-Monevo-Admin': 'true' }
  })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.version, 1)
  assert.ok(Array.isArray(body.categories))
})

test('CORS libera localhost e não libera origem externa', async () => {
  const allowed = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://localhost:5173' }
  })
  assert.equal(
    allowed.headers.get('access-control-allow-origin'),
    'http://localhost:5173'
  )

  const blocked = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://evil.example' }
  })
  assert.equal(blocked.headers.get('access-control-allow-origin'), null)
})

test('JSON malformado retorna erro JSON 400 em vez de HTML com stack', async () => {
  const response = await fetch(`${baseUrl}/api/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{'
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'JSON inválido.' })
})

test('rate limiter bloqueia após o máximo da janela', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 2 })
  const req = { socket: { remoteAddress: '10.0.0.1' } }
  const responses = [fakeResponse(), fakeResponse(), fakeResponse()]

  responses.forEach(response => {
    limiter(req, response, () => {})
  })

  assert.equal(responses[0].statusCode, 200)
  assert.equal(responses[1].statusCode, 200)
  assert.equal(responses[2].statusCode, 429)
  assert.match(responses[2].body.error, /Muitas requisições/)
})

test('acesso administrativo remoto é bloqueado por padrão', () => {
  const req = {
    socket: { remoteAddress: '192.168.0.10' },
    get: header => (header === 'x-monevo-admin' ? 'true' : undefined)
  }
  const response = fakeResponse()
  let nextCalled = false

  requireMaintenanceAccess(req, response, () => { nextCalled = true })

  assert.equal(response.statusCode, 403)
  assert.equal(nextCalled, false)
})
