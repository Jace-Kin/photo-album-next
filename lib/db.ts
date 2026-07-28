import { PrismaClient } from '@prisma/client'
import { PrismaLibSql } from '@prisma/adapter-libsql'

const adapter = new PrismaLibSql({
  url: process.env.DATABASE_URL || 'file:./prisma/dev.db',
})

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Timeout wrapper for slow network drives (H:)
function withTimeout<T>(promise: Promise<T>, ms: number, name: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Query timeout (" + name + ", " + ms + "ms)")), ms)
    }),
  ]).finally(() => { if (timer) clearTimeout(timer) })
}

export function queryWithTimeout<T>(promise: Promise<T>, name: string): Promise<T> {
  return withTimeout(promise, 12000, name)
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma