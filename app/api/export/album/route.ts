import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generateShareAlbum } from '@/lib/export/share-album'
import { getCarouselItems } from '@/lib/services/carousel'
import { webPathToDiskPath } from '@/lib/utils/disk-path'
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
    // 上限护栏:超长 ids 会打爆 SQLite IN 查询与内存(会审 P2-3)
    ids = Array.isArray(body.ids)
      ? body.ids.filter((v: unknown): v is string => typeof v === 'string').slice(0, 1000)
      : []
    includeLive = body.includeLive === true
  } catch {
    return NextResponse.json({ success: false, error: '请求体格式错误' }, { status: 400 })
  }
  if (ids.length === 0) {
    return NextResponse.json({ success: false, error: '没有可导出的照片' }, { status: 400 })
  }

  // 图片+视频全部入册(视频重编码 720p 自包含);按拍摄日期降序取库
  const photos = await prisma.photo.findMany({
    where: { id: { in: ids } },
    orderBy: [{ date: 'desc' }, { order: 'asc' }],
  })
  if (photos.length === 0) {
    return NextResponse.json({ success: false, error: '所选照片不存在' }, { status: 400 })
  }

  // 复刻影集页顶部:自定义欢迎语 + 轮播背景
  let welcomeMessage: string | undefined
  try {
    const s = await prisma.settings.findUnique({ where: { id: 'default' }, select: { welcomeMessage: true } })
    welcomeMessage = (s as { welcomeMessage?: string } | null)?.welcomeMessage || undefined
  } catch {
    // 设置读取失败用默认欢迎语
  }
  let carousel: Array<{ src: string; type: 'image' | 'video'; poster?: string }> = []
  try {
    carousel = await getCarouselItems()
  } catch {
    // 轮播读取失败则无背景轮播
  }

// web 路径含 encodeURI 编码(中文名照片),必须经 webPathToDiskPath 解码还原为磁盘
  // 原始名——此前直接 join(public, 编码路径)导致中文名照片被 fs.access 判为缺失而静默跳过
  const absPathOf = (webPath: string) => webPathToDiskPath(webPath) ?? path.join(process.cwd(), 'public', webPath)
  // Prisma 模型与前端 Photo 类型结构兼容(date/order/tags 等),仅命名空间不同
  const { html, skipped } = await generateShareAlbum(photos as unknown as Photo[], absPathOf, {
    includeLive,
    welcomeMessage,
    carousel,
  })

  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="album-share-${stamp}.html"; filename*=UTF-8''${encodeURIComponent(`溪溪成长影集-${stamp}.html`)}`,
      'Cache-Control': 'no-store',
      // 丢图(文件缺失/转码失败)如实告知前端,不再静默少照片
      'X-Album-Skipped': String(skipped),
    },
  })
}
