// Market Data Service for Monevo
// Integrates with free APIs: brapi.dev (Brazilian stocks/FIIs/ETFs) and BCB (CDI rates)

const BRAPI_BASE_URL = 'https://brapi.dev/api'
const BCB_BASE_URL = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs'

// Cache to avoid repeated requests
const quoteCache = new Map()
const CDI_CACHE_KEY = 'cdi_rates'
const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes
const CDI_CACHE_DURATION = 60 * 60 * 1000 // 1 hour for CDI

function getFromCache(key) {
  const cached = quoteCache.get(key)
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data
  }
  return null
}

function setCache(key, data) {
  quoteCache.set(key, { data, timestamp: Date.now() })
}

function getCDICache() {
  try {
    const stored = localStorage.getItem(CDI_CACHE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Date.now() - parsed.timestamp < CDI_CACHE_DURATION) {
        return parsed.data
      }
    }
  } catch {
    // Ignore cache errors
  }
  return null
}

function setCDICache(data) {
  try {
    localStorage.setItem(CDI_CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }))
  } catch {
    // Ignore cache errors
  }
}

/**
 * Fetch quote from brapi.dev for a single ticker
 * @param {string} ticker - Stock/FII/ETF ticker (e.g., "PETR4", "XPLG11", "BOVA11")
 * @returns {Promise<Object|null>} Quote data or null if unavailable
 */
export async function fetchQuote(ticker) {
  const cacheKey = `quote_${ticker.toUpperCase()}`
  const cached = getFromCache(cacheKey)
  if (cached) return cached

  try {
    const response = await fetch(`${BRAPI_BASE_URL}/quote/${ticker.toUpperCase()}?interval=1d&range=1d`)
    if (!response.ok) {
      if (response.status === 429) {
        console.warn(`Rate limited for ${ticker}`)
      }
      return null
    }
    const data = await response.json()
    if (data.results && data.results.length > 0) {
      const quote = data.results[0]
      const result = {
        ticker: quote.symbol,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange,
        changePercent: quote.regularMarketChangePercent,
        currency: quote.currency,
        marketTime: quote.regularMarketTime,
        shortName: quote.shortName,
        longName: quote.longName
      }
      setCache(cacheKey, result)
      return result
    }
    return null
  } catch (error) {
    console.error(`Error fetching quote for ${ticker}:`, error)
    return null
  }
}

/**
 * Fetch multiple quotes at once (brapi.dev supports multiple tickers)
 * @param {string[]} tickers - Array of tickers
 * @returns {Promise<Object[]>} Array of quote data
 */
export async function fetchMultipleQuotes(tickers) {
  if (!tickers.length) return []
  
  const uniqueTickers = [...new Set(tickers.map(t => t.toUpperCase()))]
  const results = []
  
  // Check cache first
  const uncachedTickers = []
  for (const ticker of uniqueTickers) {
    const cached = getFromCache(`quote_${ticker}`)
    if (cached) {
      results.push(cached)
    } else {
      uncachedTickers.push(ticker)
    }
  }
  
  if (!uncachedTickers.length) return results
  
  try {
    const tickerParam = uncachedTickers.join(',')
    const response = await fetch(`${BRAPI_BASE_URL}/quote/${tickerParam}?interval=1d&range=1d`)
    if (!response.ok) {
      if (response.status === 429) {
        console.warn('Rate limited for multiple quotes')
      }
      return results
    }
    const data = await response.json()
    if (data.results) {
      for (const quote of data.results) {
        const result = {
          ticker: quote.symbol,
          price: quote.regularMarketPrice,
          change: quote.regularMarketChange,
          changePercent: quote.regularMarketChangePercent,
          currency: quote.currency,
          marketTime: quote.regularMarketTime,
          shortName: quote.shortName,
          longName: quote.longName
        }
        setCache(`quote_${quote.symbol}`, result)
        results.push(result)
      }
    }
  } catch (error) {
    console.error('Error fetching multiple quotes:', error)
  }
  
  return results
}

/**
 * Fetch CDI daily rate from BCB (Série 12)
 * @returns {Promise<number|null>} Daily CDI rate as decimal (e.g., 0.00045 for 0.045%)
 */
export async function fetchCDIDailyRate() {
  try {
    const today = new Date()
    const startDate = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
    const formatDate = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    
    const url = `${BCB_BASE_URL}.12/dados?formato=json&dataInicial=${formatDate(startDate)}&dataFinal=${formatDate(today)}`
    const response = await fetch(url)
    if (!response.ok) return null
    
    const data = await response.json()
    if (data.length > 0) {
      // Get the most recent rate (last item)
      const latest = data[data.length - 1]
      return parseFloat(latest.valor) / 100 // Convert percentage to decimal
    }
    return null
  } catch (error) {
    console.error('Error fetching CDI daily rate:', error)
    return null
  }
}

/**
 * Fetch CDI annualized rate from BCB (Série 4389)
 * @returns {Promise<number|null>} Annualized CDI rate as decimal
 */
export async function fetchCDIAnnualRate() {
  try {
    const today = new Date()
    const startDate = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
    const formatDate = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    
    const url = `${BCB_BASE_URL}.4389/dados?formato=json&dataInicial=${formatDate(startDate)}&dataFinal=${formatDate(today)}`
    const response = await fetch(url)
    if (!response.ok) return null
    
    const data = await response.json()
    if (data.length > 0) {
      const latest = data[data.length - 1]
      return parseFloat(latest.valor) / 100
    }
    return null
  } catch (error) {
    console.error('Error fetching CDI annual rate:', error)
    return null
  }
}

/**
 * Get CDI rates with caching
 * @returns {Promise<{daily: number, annual: number, updatedAt: Date}|null>}
 */
export async function getCDIRates() {
  const cached = getCDICache()
  if (cached) return cached
  
  const [daily, annual] = await Promise.all([
    fetchCDIDailyRate(),
    fetchCDIAnnualRate()
  ])

  // Sem a API do BCB não inventa taxas: o indicador fica indisponível e o cache não é gravado.
  const hasRates = Number.isFinite(daily) && Number.isFinite(annual)
  const result = {
    daily: hasRates ? daily : null,
    annual: hasRates ? annual : null,
    updatedAt: hasRates ? new Date() : null
  }

  if (hasRates) setCDICache(result)
  return result
}

/**
 * Calculate compound CDI return for a period
 * @param {number} principal - Initial investment
 * @param {number} dailyRate - Daily CDI rate as decimal
 * @param {number} days - Number of business days
 * @param {number} cdiPercent - Percentage of CDI (1.0 = 100%)
 * @returns {number} Final amount
 */
export function calculateCDIReturn(principal, dailyRate, days, cdiPercent = 1.0) {
  if (!principal || principal <= 0) return 0
  if (!dailyRate || dailyRate <= 0) return principal
  
  const effectiveDailyRate = dailyRate * cdiPercent
  return principal * Math.pow(1 + effectiveDailyRate, days)
}

/**
 * Calculate business days between two dates (approximate)
 * @param {Date|string} startDate
 * @param {Date|string} endDate
 * @returns {number} Approximate business days
 */
export function getBusinessDays(startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24))
  // Approximate: 5/7 of total days are business days
  return Math.max(1, Math.round(totalDays * 5 / 7))
}

/**
 * Normalize ticker for brapi.dev
 * @param {string} ticker - Raw ticker
 * @returns {string} Normalized ticker
 */
export function normalizeTicker(ticker) {
  if (!ticker) return ''
  // Remove .SA suffix if present, brapi.dev handles both
  return ticker.replace('.SA', '').toUpperCase()
}

/**
 * Identify asset class from ticker/category
 * @param {string} ticker - Stock ticker
 * @param {string} categoryName - Category name
 * @returns {string} Asset class
 */
export function identifyAssetClass(ticker, categoryName) {
  const t = (ticker || '').toUpperCase()
  const c = (categoryName || '').toLowerCase()
  
  // FIIs typically end with 11
  if (t.endsWith('11')) return 'FIIs'
  
  // ETFs typically end with 11 but are not FIIs, or known ETF tickers
  const etfTickers = ['BOVA11', 'SMAL11', 'IVVB11', 'FIXA11', 'IMAB11']
  if (etfTickers.includes(t)) return 'ETFs'
  
  // Check category name
  if (c.includes('fii') || c.includes('fundo imobiliário')) return 'FIIs'
  if (c.includes('etf')) return 'ETFs'
  if (c.includes('ação') || c.includes('acoes') || c.includes('renda variável') || c.includes('renda variavel')) return 'Ações'
  if (c.includes('renda fixa') || c.includes('tesouro') || c.includes('cdb') || c.includes('lci') || c.includes('lca')) return 'Renda Fixa'
  if (c.includes('cripto') || c.includes('bitcoin') || c.includes('btc') || c.includes('eth')) return 'Criptomoedas'
  
  // Default: assume stock if ticker looks like one (4 letters + number)
  if (/^[A-Z]{4}\d{1,2}$/.test(t)) return 'Ações'
  
  return 'Outros investimentos'
}