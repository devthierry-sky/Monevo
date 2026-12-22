import { prisma } from './prisma.js'

/**
 * Executa uma transação interativa em Serializable com retry em conflito
 * (P2034). Necessário para operações que fazem read-modify-write.
 */
export async function withSerializableRetry(
  run,
  { attempts = 3, timeout, retryOn = ['P2034'] } = {}
) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(run, {
        isolationLevel: 'Serializable',
        ...(timeout ? { timeout } : {})
      })
    } catch (error) {
      if (retryOn.includes(error.code) && attempt < attempts) continue
      throw error
    }
  }
}
