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
// 把 SQLite WAL 日志合并回主 dev.db 并 truncate WAL 文件。
// WAL 模式下写入先进 dev.db-wal,主 db 不立即更新;若新进程读 WAL 不完整,编辑会"看似丢失"。
// 每次写操作(server action)成功后调用,保证主库始终是一份完整最新的数据,跨打开方式一致。
// 用 prisma 的 $executeRawUnsafe 跑 PRAGMA(底层 libsql adapter 已验证支持)。失败只记录不抛错。
export async function checkpointDb(): Promise<void> {
  try {
    await prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE)')
  } catch (e) {
    console.error('[db] wal checkpoint failed:', e instanceof Error ? e.message : e)
  }
}
