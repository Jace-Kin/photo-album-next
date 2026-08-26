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

  // 可选 {ids} 限定范围(默认全量)
  let ids: string[] | null = null
  try {
    const body = await request.json()
    if (Array.isArray(body.ids)) ids = body.ids.filter((v: unknown): v is string => typeof v === 'string')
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

  const absPathOf = (webPath: string) => path.join(process.cwd(), 'public', webPath)
  const { entries, missing } = collectBackupEntries(photos as unknown as import('@/types').Photo[], absPathOf)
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

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      streamBackupZip(manifest, entries, (chunk) => controller.enqueue(chunk))
        .then(() => controller.close())
        .catch((e) => controller.error(e))
    },
  })

  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="album-backup-${stamp}.zip"; filename*=UTF-8''${encodeURIComponent(`溪溪影集备份-${stamp}.zip`)}`,
      'Cache-Control': 'no-store',
    },
  })
}
