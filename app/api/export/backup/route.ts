import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import {
  buildManifest,
  collectBackupEntries,
  streamBackupZip,
} from '@/lib/export/backup'
import path from 'path'

// 全量备份包(方案 B):原始媒体 + 实况 + 封面 + manifest.json,流式 ZIP。
// 鉴权:仅管理员。体积约等于 public 媒体总量(~3GB),浏览器自带下载进度。

export const runtime = 'nodejs'
export const maxDuration = 1800

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }

  // 可选 {ids} 限定范围(默认全量);上限护栏防无界 IN 查询(会审 P2-3)
  let ids: string[] | null = null
  try {
    const body = await request.json()
    if (Array.isArray(body.ids)) {
      ids = body.ids.filter((v: unknown): v is string => typeof v === 'string').slice(0, 5000)
    }
  } catch {
    // 无请求体 = 全量
  }

  const photos = await prisma.photo.findMany({
    where: ids && ids.length > 0 ? { id: { in: ids } } : undefined,
    orderBy: [{ date: 'desc' }, { order: 'asc' }],
  })
  if (photos.length === 0) {
    return NextResponse.json({ success: false, error: '没有可备份的照片' }, { status: 400 })
  }

  const { entries, missing } = collectBackupEntries(photos as unknown as import('@/types').Photo[])
  if (entries.length === 0) {
    return NextResponse.json({ success: false, error: '媒体文件缺失,无法备份' }, { status: 500 })
  }

  // 附带非凭据设置(欢迎语等),便于完整恢复
  let settings: Record<string, unknown> | null = null
  try {
    const s = await prisma.settings.findUnique({ where: { id: 'default' } })
    if (s) {
      const { adminHash: _ah, visitorHash: _vh, ...rest } = s as Record<string, unknown>
      settings = rest
    }
  } catch {
    // 设置读取失败不阻塞媒体备份
  }

  const manifest = buildManifest(photos as unknown as import('@/types').Photo[], entries, missing, settings)

  // 真背压:ZIP 字节先进有界队列,pull() 才取走;队列高于阈值时 onChunk 返回
  // 未决 Promise,生成侧 await 它——慢客户端不再把 GB 级数据堆进内存。
  // cancel():客户端断开 → 置中止标志,生成循环随即止停(不再白读剩余文件)。
  const MAX_QUEUE = 8
  const queue: Uint8Array[] = []
  let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null
  let waiter: (() => void) | null = null
  let finished = false
  let failure: Error | null = null
  let cancelled = false

  const wake = () => { const w = waiter; waiter = null; w?.() }
  const waitDrain = (): Promise<void> =>
    queue.length <= MAX_QUEUE ? Promise.resolve() : new Promise((r) => { waiter = r })

  const stream = new ReadableStream<Uint8Array>({
    start(c) { ctrl = c },
    async pull(c) {
      while (queue.length === 0 && !finished && !failure) {
        await new Promise<void>((r) => { waiter = r })
      }
      while (queue.length > 0) c.enqueue(queue.shift()!)
      if (failure) c.error(failure)
      else if (finished) c.close()
      wake()
    },
    cancel() {
      cancelled = true
      wake()
    },
  })

  streamBackupZip(
    manifest,
    entries,
    (chunk) => {
      queue.push(chunk)
      wake()
      return waitDrain()
    },
    () => cancelled,
  )
    .then(() => { finished = true; wake() })
    .catch((e) => { failure = e; wake() })

  void ctrl

  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="album-backup-${stamp}.zip"; filename*=UTF-8''${encodeURIComponent(`溪溪影集备份-${stamp}.zip`)}`,
      'Cache-Control': 'no-store',
      // 磁盘上已缺失的媒体数:随响应头发给前端提示,别让用户把不完整的包
      // 当成"全量备份"收好 —— 否则要等到恢复时才发现少了东西(会审补充)
      'X-Backup-Missing': String(missing.length),
      'X-Backup-Photos': String(photos.length),
      'X-Backup-Files': String(entries.length),
    },
  })
}
