import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generatePhotoBook } from '@/lib/export/photo-book'
import type { Photo } from '@/types'
import path from 'path'
import { webPathToDiskPath } from '@/lib/utils/disk-path'

// PDF 成长册导出(方案 C):
// POST { ids: string[] } —— 按当前筛选结果排版生成 A4 图文册,返回 application/pdf 附件。
// 鉴权与耗时特性同 /api/export/album:仅管理员,248 张约 1~2 分钟。

export const runtime = 'nodejs'
export const maxDuration = 300

/** 单次导出照片数上限(护栏:PDF 全部 JPEG 常驻内存) */
export const MAX_EXPORT_IDS = 1000

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }

  let ids: string[]
  let truncated = 0
  try {
    const body = await request.json()
    const requested = Array.isArray(body.ids)
      ? body.ids.filter((v: unknown): v is string => typeof v === 'string')
      : []
    // 上限护栏(会审 P2-3):PDF 全部 JPEG 常驻内存,ids 无界会被打爆。
    // 截断张数如实上报,前端据此提示,不做静默截断
    truncated = Math.max(0, requested.length - MAX_EXPORT_IDS)
    ids = requested.slice(0, MAX_EXPORT_IDS)
  } catch {
    return NextResponse.json({ success: false, error: '请求体格式错误' }, { status: 400 })
  }
  if (ids.length === 0) {
    return NextResponse.json({ success: false, error: '没有可导出的照片' }, { status: 400 })
  }

  const photos = await prisma.photo.findMany({
    where: { id: { in: ids }, type: { not: 'video' } },
    orderBy: [{ date: 'desc' }, { order: 'asc' }],
  })
  if (photos.length === 0) {
    return NextResponse.json({ success: false, error: '所选照片均为视频或不存在' }, { status: 400 })
  }
  // 被过滤掉的视频数(本册无法承载动图)——封面如实标注,不让用户以为导全了
  const videoCount = ids.length - photos.length

  // web 路径含 encodeURI 编码(中文名照片),必须解码还原磁盘原始名(同 album 路由)
  const absPathOf = (webPath: string) => webPathToDiskPath(webPath) ?? path.join(process.cwd(), 'public', webPath)
  let pdf: Buffer
  try {
    pdf = await generatePhotoBook(photos as unknown as Photo[], absPathOf, { videoCount })
  } catch (error) {
    // 字体缺失等环境问题给出可操作提示
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }

  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="photo-book-${stamp}.pdf"; filename*=UTF-8''${encodeURIComponent(`溪溪成长册-${stamp}.pdf`)}`,
      'Cache-Control': 'no-store',
      // 供前端提示:超上限被截断的张数
      'X-Book-Truncated': String(truncated),
    },
  })
}
