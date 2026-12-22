import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { installFetchMock, jsonResponse } from './helpers/mockApi.js'

const { dataService } = await import('../src/services/dataService.js')

let calls
let handler

beforeEach(() => {
  handler = () => []
  calls = installFetchMock(call => handler(call))
})

test('cria categoria enviando o contrato do backend', async () => {
  handler = call => (call.method === 'POST' ? { id: 'cat-1', ...call.body } : [])

  const created = await dataService.categories.create({
    name: 'Moradia', type: 'expense', icon: 'Home', color: '#f85149'
  })

  assert.equal(created.id, 'cat-1')
  const post = calls.find(c => c.method === 'POST')
  assert.ok(post.url.endsWith('/categories'))
  assert.deepEqual(post.body, {
    name: 'Moradia', type: 'expense', icon: 'Home', color: '#f85149'
  })
})

test('edita categoria mesclando o registro atual com alterações parciais', async () => {
  handler = call => {
    if (call.method === 'GET') {
      return { id: 'cat-1', name: 'Moradia', type: 'expense', icon: 'Home', color: '#f85149' }
    }
    if (call.method === 'PUT') return { id: 'cat-1', ...call.body }
    return []
  }

  const updated = await dataService.categories.update('cat-1', { icon: 'Wallet' })

  assert.equal(updated.icon, 'Wallet')
  assert.equal(updated.name, 'Moradia')
  assert.equal(updated.type, 'expense')
})

test('exclui categoria e reatribui via rota dedicada', async () => {
  handler = call => {
    if (call.method === 'POST') return { transactions: 2, budgets: 1, mergedBudgets: 1 }
    if (call.method === 'DELETE') return { message: 'ok' }
    return []
  }

  await dataService.categories.delete('cat-1')
  const result = await dataService.categories.reassignAndDelete('cat-1', 'cat-2')

  assert.equal(result.mergedBudgets, 1)
  const deleteCall = calls.find(c => c.method === 'DELETE')
  assert.ok(deleteCall.url.endsWith('/categories/cat-1'))
  const reassignCall = calls.find(c => c.method === 'POST')
  assert.ok(reassignCall.url.endsWith('/categories/cat-1/reassign'))
  assert.deepEqual(reassignCall.body, { targetId: 'cat-2' })
})

test('propaga erro estruturado da API (field/status)', async () => {
  handler = () => jsonResponse(
    { error: 'Já existe uma categoria com este nome neste tipo', field: 'name' },
    409
  )

  await assert.rejects(
    dataService.categories.create({ name: 'Repetida', type: 'expense' }),
    error => error.field === 'name' && error.status === 409 && /Já existe/.test(error.message)
  )
})

test('erro de validação do zod expõe a primeira mensagem de campo', async () => {
  handler = () => jsonResponse({
    error: 'Dados inválidos.',
    details: { fieldErrors: { name: ['O nome é obrigatório'] } }
  }, 400)

  await assert.rejects(
    dataService.categories.create({ name: '', type: 'expense' }),
    error => error.status === 400 && error.message === 'O nome é obrigatório'
  )
})
