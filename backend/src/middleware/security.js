const LOOPBACK_ADDRESSES = new Set([
  '127.0.0.1',
  '::1',
  '::ffff:127.0.0.1'
])

export function isLoopbackRequest(req) {
  const address = req.socket?.remoteAddress || ''
  return LOOPBACK_ADDRESSES.has(address)
}

/**
 * Operações administrativas exigem um header customizado (que força
 * preflight no navegador) e, por padrão, origem loopback.
 */
export function requireMaintenanceAccess(req, res, next) {
  if (req.get('x-monevo-admin') !== 'true') {
    return res.status(403).json({
      error: 'Operação administrativa não autorizada.'
    })
  }

  const allowRemote = process.env.MAINTENANCE_ALLOW_REMOTE === 'true'

  if (!allowRemote && !isLoopbackRequest(req)) {
    return res.status(403).json({
      error: 'Operação administrativa permitida apenas a partir do próprio computador.'
    })
  }

  return next()
}

/**
 * Rate limit em memória, sem dependência externa. Suficiente para uma
 * aplicação pessoal; não substitui autenticação.
 */
export function createRateLimiter({ windowMs = 60000, max = 100 } = {}) {
  const hits = new Map()

  return (req, res, next) => {
    const now = Date.now()
    const key = req.socket?.remoteAddress || 'unknown'
    const entry = hits.get(key)

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs })

      if (hits.size > 1000) {
        for (const [address, value] of hits) {
          if (value.resetAt <= now) hits.delete(address)
        }
      }

      return next()
    }

    entry.count += 1

    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
      return res.status(429).json({
        error: 'Muitas requisições. Tente novamente em instantes.'
      })
    }

    return next()
  }
}

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cache-Control', 'no-store')
  next()
}
