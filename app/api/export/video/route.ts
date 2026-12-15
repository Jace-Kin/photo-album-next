import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import {
  SLIDESHOW,
  encodeSlideshow,
  normalizeImages,
} from '@/lib/export/slideshow'
import { estimateDurationSec, resolvePerPhoto } from '@/lib/export/slideshow-config'
import type { Photo } from '@/types'
import path from 'path'
import { webPathToDiskPath } from '@/lib/utils/disk-path'
import { promises as fs } from 'fs'
import { createReadStream } from 'fs'
import { Readable } from 'stream'

// 幻灯片视频导出(方案 D):编码耗时数分钟,采用后台任务模式——
// POST 启动任务返回 jobId;GET ?job= 轮询进度;GET ?job=&download=1 下载成品。
// 任务表在内存(重启即失效,成品文件保留至下次清理)。

export const runtime = 'nodejs'
export const maxDuration = 300

interface VideoJob {
  status: 'processing' | 'done' | 'error'
  progress: number
  stage: string
  file?: string
  error?: string
  startedAt: number
}

const jobs = new Map<string, VideoJob>()

/** 清理 24 小时前的成品/工作目录与对应任务;
 * error 任务与卡死任务按 startedAt 一并清扫(它们没有 file 可反查,会审 P2-7)。 */
async function cleanupOld() {
  const now = Date.now()
  for (const [id, job] of jobs) {
    const stale = now - job.startedAt > 24 * 3600 * 1000
    const stuck = job.status === 'processing' && now - job.startedAt > 30 * 60 * 1000
    if (stale || stuck) {
      jobs.delete(id)
      if (job.file) {
        await fs.rm(path.dirname(job.file), { recursive: true, force: true }).catch(() => {})
      }
    }
  }
  const dir = path.join(process.cwd(), 'temp', 'exports')
  try {
    const items = await fs.readdir(dir)
    for (const item of items) {
      const stat = await fs.stat(path.join(dir, item))
      if (now - stat.mtimeMs > 24 * 3600 * 1000) {
        await fs.rm(path.join(dir, item), { recursive: true, force: true })
      }
    }
  } catch {
    // 目录不存在等,忽略
  }
}

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }

  let ids: string[]
  try {
    const body = await request.json()
    ids = Array.isArray(body.ids) ? body.ids.filter((v: unknown): v is string => typeof v === 'string') : []
  } catch {
    return NextResponse.json({ success: false, error: '请求体格式错误' }, { status: 400 })
  }
  if (ids.length === 0) {
    return NextResponse.json({ success: false, error: '没有可用的照片' }, { status: 400 })
  }

  const photos = (await prisma.photo.findMany({
    where: { id: { in: ids }, type: { not: 'video' } },
    orderBy: [{ date: 'desc' }, { order: 'asc' }],
  })) as unknown as Photo[]
  if (photos.length === 0) {
    return NextResponse.json({ success: false, error: '所选照片均为视频或不存在' }, { status: 400 })
  }

  const capped = photos.slice(0, SLIDESHOW.MAX_PHOTOS)
  // 停留时长按数量分档:照片越多单张越短,片长与编码时间控制在可接受范围
  const perPhoto = resolvePerPhoto(capped.length)

  // 并发护栏:单个任务的滤镜图在 250 张时是 250 条 zoompan 链,ffmpeg 需同时持有
  // 大量中间帧(单任务即 GB 级)。同时只允许 1 个任务在跑,其余排队;避免连点导出
  // 把进程打爆(2026-09-30 会审 P1-4)
  const MAX_CONCURRENT = 1
  const activeCount = () => Array.from(jobs.values()).filter((j) => j.status === 'processing').length
  if (activeCount() >= MAX_CONCURRENT) {
    return NextResponse.json({ success: false, error: '已有幻灯片任务在编码,请等它完成再试' }, { status: 429 })
  }

  const jobId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const workDir = path.join(process.cwd(), 'temp', 'exports', jobId)
  const outFile = path.join(workDir, 'slideshow.mp4')
  // file 在任务**开始前**就登记:清理逻辑靠它反查工作目录。此前只在成功分支
  // (L125)赋值,失败/卡死的任务 file 为 undefined,归一化出来的 250 张
  // 2400×1350 JPEG(约 100MB)会一直留到 24 小时后的目录扫描才消失
  jobs.set(jobId, { status: 'processing', progress: 0, stage: '准备素材', startedAt: Date.now(), file: outFile })

  void cleanupOld()

  // 后台执行,立即返回 jobId
  ;(async () => {
    const job = jobs.get(jobId)!
    try {
      // web 路径含 encodeURI 编码(中文名照片),必须解码还原磁盘原始名(同 album/book 路由)
      const absPathOf = (webPath: string) => webPathToDiskPath(webPath) ?? path.join(process.cwd(), 'public', webPath)
      job.stage = '归一化照片'
      const imgs = await normalizeImages(capped, absPathOf, workDir, (done, total) => {
        job.progress = 0.3 * (done / total)
      })
      job.stage = '编码视频'
      await encodeSlideshow(imgs, outFile, workDir, (ratio) => {
        job.progress = 0.3 + 0.7 * ratio
      }, perPhoto)
      job.status = 'done'
      job.progress = 1
      job.stage = '完成'
      job.file = outFile
    } catch (error) {
      job.status = 'error'
      job.error = (error as Error).message
    }
  })()

  return NextResponse.json({
    success: true,
    jobId,
    used: capped.length,
    omitted: photos.length - capped.length,
    perPhoto,
    estimatedSec: Math.round(estimateDurationSec(capped.length, perPhoto)),
  })
}

export async function GET(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  // 状态查询也顺带清理:原实现只在"下一个导出任务"触发清理,长期不用幻灯片
  // 功能时上次产物会一直沉积占磁盘(2026-09-30)
  void cleanupOld()
  const { searchParams } = new URL(request.url)
  const jobId = searchParams.get('job')
  const job = jobId ? jobs.get(jobId) : undefined
  if (!job) {
    return NextResponse.json({ success: false, error: '任务不存在或已过期' }, { status: 404 })
  }

  if (searchParams.get('download') === '1') {
    if (job.status !== 'done' || !job.file) {
      return NextResponse.json({ success: false, error: '任务尚未完成' }, { status: 400 })
    }
    // 流式返回:成品可达 100~300MB,readFile 会双倍内存尖峰(会审 P2-8)
    const stat = await fs.stat(job.file)
    const nodeStream = createReadStream(job.file)
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    return new NextResponse(Readable.toWeb(nodeStream) as unknown as ReadableStream, {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(stat.size),
        'Content-Disposition': `attachment; filename="slideshow-${stamp}.mp4"; filename*=UTF-8''${encodeURIComponent(`溪溪幻灯片-${stamp}.mp4`)}`,
        'Cache-Control': 'no-store',
      },
    })
  }

  return NextResponse.json({
    success: true,
    status: job.status,
    progress: Math.round(job.progress * 100),
    stage: job.stage,
    error: job.error,
  })
}
