import express from 'express'
import cors from 'cors'
import { prisma } from './lib/prisma.js'
import categoryRoutes from './routes/categoryRoutes.js'
import transactionRoutes from './routes/transactionRoutes.js'
import recurringBillRoutes from './routes/recurringBillRoutes.js'
import budgetRoutes from './routes/budgetRoutes.js'

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/categories', categoryRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/recurring-bills', recurringBillRoutes)
app.use('/api/budgets', budgetRoutes)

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

export default app