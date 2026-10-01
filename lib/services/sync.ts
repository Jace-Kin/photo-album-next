import { readdirSync, statSync, existsSync } from 'fs'
import { join } from 'path'
import { prisma } from '@/lib/db'
import { generateVideoThumbnail, defaultThumbWebPath, upgradeVideoThumbnailTo4K } from '@/lib/services/thumbnail'
import {
  photoHasLiveMotion,
  extractLiveMotion,
  defaultMotionWebPath,
  motionClipFileOk,
} from '@/lib/services/motion'
import { revalidatePath } from 'next/cache'
import { isTestFixtureName } from '@/lib/test-fixtures'

export interface SyncResult {
  added: number
  removed: number
  restored: number
  scanned: number
  skipped: boolean
  reason?: string
  motionClips: number
}

// 磁盘照片目录。本地 dev/桌面端场景下物理路径稳定。
const PHOTOS_DIR = join(process.cwd(), 'public', 'photos')
const VIDEO_EXT = /\.(mp4|mov)$/i
const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp|heic|heif)$/i
// 照片文件名可能含中文/空格(如「微信图片_20260927….jpg」),而 next/image 的
// url 查询参数必须是 percent-encoded,否则 /_next/image 直接返回 400、图片加载失败。
// 所以入库时就把 path 编码;encodeURI 会把非 ASCII 与空格转成 %XX,已编码的则原样保留。
const webPhotoPath = (filename: string) => '/photos/' + encodeURI(filename)
// 限流:同一进程内 3 秒内不重复扫盘,避免每次画廊请求都全量比对。
const MIN_INTERVAL_MS = 3000
// 减量同步宽限期:磁盘上消失的文件先记一笔,满 15 秒后再次同步仍缺席才删 Photo 行。
// 为防"复制途中、临时移走做整理"这类瞬时缺失误删 Photo 行。进程重启缓存即重置。
const REMOVE_GRACE_MS = 15_000

// 进程内并发锁:同一时刻只跑一个同步,后续调用复用进行中的 Promise。
let inProgress: Promise<SyncResult> | null = null
let lastSyncAt = 0
// filename -> 首次发现缺席的时间戳。进程内持久。磁盘恢复则清除。
const recentlyMissing = new Map<string, number>()

const thumbInFlight = new Map<string, Promise<void>>()

/**
 * 后台异步生成 / 超分视频封面(fire-and-forget),绝不阻塞 sync 主流程。两阶段:
 *   阶段1:fastFirst 立即写 1080 忠实帧(几秒)→ 回写 thumbnailPath + 刷新,画廊秒出封面;
 *   阶段2:upgradeVideoThumbnailTo4K 跑 realsr 4x 真超分(~100s/张,GTX1050)→ 覆盖同一 jpg,
 *         再回写(同值)触发 Prisma @updatedAt 刷新 → 前端按 updatedAt 破缓存自动重拉 4K。
 * 同一 filename 进程内单飞,避免多次 sync 并发重复跑超分浪费 GPU。
 * 依赖长驻 Node 进程(本地 dev / standalone):后台 Promise 在进程内持续运行至完成。
 */
export function scheduleVideoThumbAsync(filename: string): void {
  if (thumbInFlight.has(filename)) return
  const task = (async () => {
    try {
      const thumbWeb = defaultThumbWebPath(filename)
      // 阶段1:1080 忠实帧立即顶上
      const fast = await generateVideoThumbnail(join(PHOTOS_DIR, filename), thumbWeb, { fastFirst: true })
      if (fast) {
        const row = await prisma.photo.findFirst({ where: { filename }, select: { id: true } })
        if (row) {
          await prisma.photo.update({ where: { id: row.id }, data: { thumbnailPath: fast } })
          revalidatePath('/gallery')
          revalidatePath('/')
        }
        // 阶段2:后台升级 4K(无 realsr 则原样 1080,不覆盖)。成功后再次回写刷新 updatedAt 破前端缓存。
        const upgraded = await upgradeVideoThumbnailTo4K(join(PHOTOS_DIR, filename), thumbWeb)
        if (upgraded) {
          const row2 = await prisma.photo.findFirst({ where: { filename }, select: { id: true } })
          if (row2) {
            await prisma.photo.update({ where: { id: row2.id }, data: { thumbnailPath: fast } })
            revalidatePath('/gallery')
            revalidatePath('/')
          }
        }
      }
    } catch (e) {
      console.warn('Background video thumbnail failed:', filename, e)
    } finally {
      thumbInFlight.delete(filename)
    }
  })()
  thumbInFlight.set(filename, task)
}

// 从文件名解析拍摄时间。覆盖两种命名:
//   IMG20251129160416.jpg   -> YYYYMMDDHHMMSS
//   IMG_20260217_160652.jpg -> YYYYMMDD_HHMMSS
export function parseDateFromFilename(filename: string): Date | null {
  const m = filename.match(/(\d{4})(\d{2})(\d{2})[_]?(\d{2})(\d{2})(\d{2})/)
  if (!m) return null
  const y = +m[1]
  const mo = +m[2]
  const d = +m[3]
  const h = +m[4]
  const mi = +m[5]
  const s = +m[6]
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, mo - 1, d, h, mi, s, 0)
  return isNaN(dt.getTime()) ? null : dt
}

/**
 * sweep：自愈补全 image 行的实况动态剪辑。
 * 处理 type='image' 且 livePhotoVideoPath 为空、或剪辑文件已丢失的行；
 * 命中头部动态标记才整盘读+抽取,否则跳过,绝不把普通照片误判为动态。
 * 返回本次补全的剪辑数（已就位的行 0 成本跳过,故日常 sync 不会变慢）。
 */
async function sweepLiveMotion(): Promise<number> {
  const imagePhotos = await prisma.photo.findMany({
    where: { type: 'image' },
    select: { id: true, filename: true, livePhotoVideoPath: true },
  })
  let swept = 0
  for (const p of imagePhotos) {
    const needRebuild = !p.livePhotoVideoPath || !motionClipFileOk(p.livePhotoVideoPath)
    if (!needRebuild) continue
    const abs = join(PHOTOS_DIR, p.filename)
    if (!existsSync(abs)) continue
    if (!photoHasLiveMotion(abs)) continue
    const motionWeb = defaultMotionWebPath(p.filename)
    const out = extractLiveMotion(abs, motionWeb)
    if (out) {
      await prisma.photo.update({ where: { id: p.id }, data: { livePhotoVideoPath: out } })
      swept++
    }
  }
  return swept
}

export async function syncPhotosFromDisk(force = false): Promise<SyncResult> {
  // 复用进行中的同步,避免并发写库
  if (inProgress) return inProgress
  // 限流:刚同步过就跳过,避免高频请求拖慢页面首字节
  if (!force && Date.now() - lastSyncAt < MIN_INTERVAL_MS) {
    return { added: 0, restored: 0, removed: 0, scanned: 0, motionClips: 0, skipped: true, reason: 'throttled' }
  }

  inProgress = (async (): Promise<SyncResult> => {
    try {
      let files: string[] = []
      try {
        files = readdirSync(PHOTOS_DIR).filter((f) =>
          /\.(jpg|jpeg|png|gif|webp|mp4|mov)$/i.test(f)
        ).filter((f) => !isTestFixtureName(f)) // 测试夹具永不进库
      } catch {
        return { added: 0, restored: 0, removed: 0, scanned: 0, motionClips: 0, skipped: true, reason: 'photos-dir-missing' }
      }

      const existing = await prisma.photo.findMany({ select: { id: true, filename: true } })
      const existingByFilename = new Map(existing.map((r) => [r.filename, r.id] as const))
      const fileSet = new Set(files)

      // 增量:磁盘有、DB 无(交给事务里决定是新建还是从归档恢复)
      const toAdd = files.filter((f) => !existingByFilename.has(f))
      // 减量候选:DB 有、磁盘无
      const absentOnDisk = existing.filter((r) => !fileSet.has(r.filename)).map((r) => r.filename)

      // 宽限期筛选:首次缺席只记账,满 REMOVE_GRACE_MS 且仍缺席才真删
      const now = Date.now()
      const trulyRemoveFilenames: string[] = []
      for (const f of absentOnDisk) {
        const firstSeen = recentlyMissing.get(f)
        if (firstSeen === undefined) {
          recentlyMissing.set(f, now)
          continue
        }
        if (now - firstSeen >= REMOVE_GRACE_MS) {
          trulyRemoveFilenames.push(f)
          recentlyMissing.delete(f)
        }
      }
      // 处理"缺席后又出现":清掉它的宽限记录
      const absentOnDiskSet = new Set(absentOnDisk)
      for (const [f] of recentlyMissing) {
        if (!absentOnDiskSet.has(f)) recentlyMissing.delete(f) // 当前项删除,for..of 安全
      }

      if (toAdd.length === 0 && trulyRemoveFilenames.length === 0) {
        // 无增减也要补全视频缩略图（迁移后/历史存量自愈），再返回。
        const videoExisting = await prisma.photo.findMany({ where: { type: 'video' }, select: { id: true, filename: true, thumbnailPath: true } })
        for (const v of videoExisting) {
          const fileOk = v.thumbnailPath && existsSync(join(process.cwd(), 'public', v.thumbnailPath))
          if (!fileOk) scheduleVideoThumbAsync(v.filename)
        }
        // 同步补全实况动态剪辑（历史存量/迁移后/剪辑文件丢失自愈）
        const motionClips = await sweepLiveMotion()
        return { added: 0, restored: 0, removed: 0, scanned: files.length, motionClips, skipped: false }
      }

      // 新建行的 order 接在当前最大值之后;从归档恢复的行沿用其归档 order
      const maxRow = await prisma.photo.aggregate({ _max: { order: true } })
      let order = (maxRow._max.order ?? 0) + 1

      let added = 0
      let restored = 0
      let removed = 0

      // 对新增视频文件预生成缩略图、对新增实况照片预抽取动态（均在事务外执行，
      // 避免 ffmpeg/整盘读写到交互式事务里撑爆超时）。
      // 恢复自归档的视频直接沿用 archived.thumbnailPath；
      // 恢复自归档的实况照片沿用 archived.livePhotoVideoPath,文件已丢失由下方 sweep 兜底重生。
      const newMotion = new Map<string, string | null>()
      for (const f of toAdd) {
        if (IMAGE_EXT.test(f)) {
          // 先读头部标记筛掉绝大多数普通照片,命中才整盘读抽取尾部 MP4。
          if (photoHasLiveMotion(join(PHOTOS_DIR, f))) {
            const motionWeb = defaultMotionWebPath(f)
            const out = extractLiveMotion(join(PHOTOS_DIR, f), motionWeb)
            if (out) newMotion.set(f, out)
          }
        }
      }

      // 所有归档/恢复/删除都在一个交互式事务里,中途失败整体回滚
      await prisma.$transaction(async (tx) => {
        // 1) 删除前快照:把要删的 Photo 全行元数据(含 tags 名字)归档到 DeletedPhoto,
        //    后续如文件回到磁盘可 1:1 还原,绝无 description/标签/排序丢失。
        if (trulyRemoveFilenames.length > 0) {
          const rowsToArchive = await tx.photo.findMany({
            where: { filename: { in: trulyRemoveFilenames } },
            include: { tags: { include: { tag: true } } },
          })
          for (const r of rowsToArchive) {
            const tagsJson = JSON.stringify(r.tags.map((rt) => rt.tag.name))
            const archived = {
              id: r.id,
              filename: r.filename,
              path: r.path,
              date: r.date,
              exifDate: r.exifDate,
              description: r.description,
              order: r.order,
              isCover: r.isCover,
              isFavorite: r.isFavorite,
              type: r.type,
              thumbnailPath: r.thumbnailPath,
              livePhotoVideoPath: r.livePhotoVideoPath,
              tagsJson,
              originalCreatedAt: r.createdAt,
              deletedAt: new Date(),
            }
            await tx.deletedPhoto.upsert({
              where: { filename: r.filename },
              create: archived,
              update: archived,
            })
          }
          const removeIds = rowsToArchive.map((r) => r.id)
          if (removeIds.length > 0) {
            await tx.photoTag.deleteMany({ where: { photoId: { in: removeIds } } })
            await tx.photo.deleteMany({ where: { id: { in: removeIds } } })
          }
          removed = removeIds.length
        }

        // 2) 增量:先查 DeletedPhoto 归档——命中即按归档元数据 1:1 恢复(保留用户手改
        //    的 description/tags/order/isCover/date 等),并清掉归档;
        //    未命中则按文件名/磁盘 mtime 新建。
        for (const f of toAdd) {
          const archived = await tx.deletedPhoto.findUnique({ where: { filename: f } })
          if (archived) {
            const tagNames = JSON.parse(archived.tagsJson) as string[]
            await tx.photo.create({
              data: {
                id: archived.id,
                filename: archived.filename,
                path: webPhotoPath(archived.filename),
                date: archived.date,
                exifDate: archived.exifDate,
                description: archived.description,
                order: archived.order,
                isCover: archived.isCover,
                isFavorite: archived.isFavorite,
                type: archived.type,
                thumbnailPath: archived.thumbnailPath,
                livePhotoVideoPath: archived.livePhotoVideoPath,
                tags: {
                  create: tagNames.map((name) => ({
                    tag: {
                      connectOrCreate: {
                        where: { name },
                        create: { id: crypto.randomUUID(), name },
                      },
                    },
                  })),
                },
                createdAt: archived.originalCreatedAt,
              },
            })
            await tx.deletedPhoto.delete({ where: { filename: f } })
            restored++
          } else {
            const parsed = parseDateFromFilename(f)
            const date = parsed ?? statSync(join(PHOTOS_DIR, f)).mtime
            const exifDate = parsed ?? null
            await tx.photo.create({
              data: {
                id: crypto.randomUUID(),
                filename: f,
                path: webPhotoPath(f),
                date,
                exifDate,
                order: order++,
                type: VIDEO_EXT.test(f) ? 'video' : 'image',
                thumbnailPath: null, // 视频封面由事务后 sweep 异步生成
                livePhotoVideoPath: newMotion.get(f) ?? null,
              },
            })
            added++
          }
        }
      })

      // sweep：补全 video 行缺失的缩略图（恢复自归档但文件已丢、或历史存量缺字段）。自愈机制。
      const videoPhotos = await prisma.photo.findMany({ where: { type: 'video' }, select: { id: true, filename: true, thumbnailPath: true } })
      for (const v of videoPhotos) {
        const fileOk = v.thumbnailPath && existsSync(join(process.cwd(), 'public', v.thumbnailPath))
        if (!fileOk) scheduleVideoThumbAsync(v.filename)
      }

      // sweep：补全 image 行缺失的实况动态剪辑（恢复自归档但文件已丢、或历史存量）。自愈机制。
      const motionClips = await sweepLiveMotion()

      return { added, restored, removed, scanned: files.length, motionClips, skipped: false }
    } finally {
      lastSyncAt = Date.now()
      inProgress = null
    }
  })()

  return inProgress
}
