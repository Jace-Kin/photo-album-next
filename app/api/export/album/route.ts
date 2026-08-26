import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generateShareAlbum } from '@/lib/export/share-album'
import type { Photo } from '@/types'
import path from 'path'

// 单文件 HTML 分享相册导出(方案 A):
// POST { ids: string[] } —— 导出指定照片(前端传当前筛选结果),返回 text/html 附件。
// 鉴权:导出包含全部私密照片与描述,必须管理员(访问者/匿名一律拒)。
// 耗时:248 张约 1~2 分钟(sharp 逐张压图),前端以"生成中"状态等待。

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }

  let ids: string[]
  let includeLive = false
  try {
    const body = await request.json()
    ids = Array.isArray(body.ids) ? body.ids.filter((v: unknown): v is string => typeof v === 'string') : []
    includeLive = body.includeLive === true
  } catch {
    return NextResponse.json({ success: false, error: '请求体格式错误' }, { status: 400 })
  }
  if (ids.length === 0) {
    return NextResponse.json({ success: false, error: '没有可导出的照片' }, { status: 400 })
  }

  // 按拍摄日期降序取库,保证册子时间线有序
  const photos = await prisma.photo.findMany({
    where: { id: { in: ids }, type: { not: 'video' } },
    orderBy: [{ date: 'desc' }, { order: 'asc' }],
  })
  if (photos.length === 0) {
    return NextResponse.json({ success: false, error: '所选照片均为视频或不存在' }, { status: 400 })
  }

  const absPathOf = (webPath: string) => path.join(process.cwd(), 'public', webPath)
  // Prisma 模型与前端 Photo 类型结构兼容(date/order/tags 等),仅命名空间不同
  const { html } = await generateShareAlbum(photos as unknown as Photo[], absPathOf, { includeLive })

  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="album-share-${stamp}.html"; filename*=UTF-8''${encodeURIComponent(`溪溪成长影集-${stamp}.html`)}`,
      'Cache-Control': 'no-store',
    },
  })
}
