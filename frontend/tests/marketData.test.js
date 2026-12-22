import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { installMemoryStorage } from './helpers/memoryStorage.js'

installMemoryStorage()
const { getCDIRates, identifyAssetClass } = await import('../src/services/marketData.js')

const originalFetch = globalThis.fetch

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('sem a API do BCB não inventa taxa CDI nem grava cache', async () => {
  globalThis.fetch = async () => ({ ok: false, json: async () => [] })

  const rates = await getCDIRates()

  assert.equal(rates.daily, null)
  assert.equal(rates.annual, null)
  assert.equal(localStorage.getItem('cdi_rates'), null)
})

test('com a API do BCB usa as taxas reais e grava cache', async () => {
  globalThis.fetch = async (url) => ({
    ok: true,
    json: async () => (String(url).includes('4389') ? [{ valor: '13.65' }] : [{ valor: '0.0508' }])
  })

  const rates = await getCDIRates()

  assert.equal(rates.daily, 0.000508)
  assert.equal(rates.annual, 0.1365)
  assert.ok(localStorage.getItem('cdi_rates'))
})

test('ETFs conhecidos são classificados antes do sufixo 11 de FII', () => {
  assert.equal(identifyAssetClass('BOVA11'), 'ETFs')
  assert.equal(identifyAssetClass('XPLG11'), 'FIIs')
  assert.equal(identifyAssetClass('PETR4'), 'Ações')
  assert.equal(identifyAssetClass('', 'Renda Fixa'), 'Renda Fixa')
  assert.equal(identifyAssetClass('', 'Fundo imobiliário'), 'FIIs')
})
