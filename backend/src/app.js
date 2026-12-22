import express from 'express'
import cors from 'cors'
import { prisma } from './lib/prisma.js'
import categoryRoutes from './routes/categoryRoutes.js'
import transactionRoutes from './routes/transactionRoutes.js'
import recurringBillRoutes from './routes/recurringBillRoutes.js'
import budgetRoutes from './routes/budgetRoutes.js'
import goalRoutes from './routes/goalRoutes.js'
import investmentRoutes from './routes/investmentRoutes.js'
import maintenanceRoutes from './routes/maintenanceRoutes.js'
import {
  createRateLimiter,
  requireMaintenanceAccess,
  securityHeaders
} from './middleware/security.js'

const app = express()

app.disable('x-powered-by')

const extraOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)

function isAllowedOrigin(origin) {
  if (!origin) return true
  if (extraOrigins.includes(origin)) return true

  try {
    const url = new URL(origin)
    return (
      ['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname) &&
      ['http:', 'https:'].includes(url.protocol)
    )
  } catch {
    return false
  }
}

app.use(securityHeaders)
app.use(cors({
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin))
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'X-Monevo-Admin']
}))

const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 300 })
const maintenanceLimiter = createRateLimiter({ windowMs: 60_000, max: 20 })

// Manutenção usa limite de corpo maior e exige header administrativo.
// Precisa ser montada antes do parser global (limite menor).
app.use(
  '/api/maintenance',
  express.json({ limit: '10mb' }),
  maintenanceLimiter,
  requireMaintenanceAccess,
  maintenanceRoutes
)

app.use(express.json({ limit: '1mb' }))
app.use('/api', apiLimiter)

app.use('/api/categories', categoryRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/recurring-bills', recurringBillRoutes)
app.use('/api/budgets', budgetRoutes)
app.use('/api/goals', goalRoutes)
app.use('/api/investments', investmentRoutes)

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`

    res.status(200).json({
      status: 'ok',
      message: 'Monevo API is running',
      database: 'connected'
    })
  } catch (error) {
    console.error('Health check error:', error)

    res.status(503).json({
      status: 'error',
      message: 'Database connection failed',
      database: 'disconnected'
    })
  }
})

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' })
})

// Handler final: evita HTML com stack trace (JSON malformado, corpo grande etc.).
app.use((error, req, res, next) => {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido.' })
  }

  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Payload muito grande.' })
  }

  console.error(error)
  return res.status(500).json({ error: 'Erro interno do servidor.' })
})

export default app
