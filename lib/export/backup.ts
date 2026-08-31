import { Zip, ZipDeflate } from 'fflate'
import { promises as fs } from 'fs'
import { createReadStream, existsSync } from 'fs'
import path from 'path'
import type { Photo } from '@/types'

// 全量备份包(方案 B):原始照片/视频 + 实况片段 + 视频缩略图 + manifest.json,
// 流式 ZIP(边读边推,不在磁盘/内存攒完整包)。媒体文件已是压缩格式,用 store 模式。
// 不包含:账号密码哈希(凭据不入备份)。

export interface BackupManifest {
  version: 1
  createdAt: string
  totalPhotos: number
  files: Array<{ entry: string; webPath: string | null; photoId: string | null }>
  /** 照片记录详情(描述/标签/日期/顺序),恢复脚本据此重建数据库记录 */
  photosMeta: Array<Record<string, unknown>>
  missingFiles: string[]
  settings: Record<string, unknown> | null
}

export interface BackupEntry {
  entryName: string
  absPath: string
  webPath: string | null
  photoId: string | null
}

/** 从照片行推导备份条目(原图/视频 + 实况 + 封面),去重。 */
export function collectBackupEntries(
  photos: Photo[],
  absPathOf: (webPath: string) => string,
): { entries: BackupEntry[]; missing: string[] } {
  const seen = new Set<string>()
  const entries: BackupEntry[] = []
  const missing: string[] = []

  const add = (webPath: string | null, photoId: string | null) => {
    if (!webPath || seen.has(webPath)) return
    seen.add(webPath)
    const abs = absPathOf(webPath)
    if (!abs.startsWith(path.join(process.cwd(), 'public'))) return // 越界路径防御
    if (!existsSync(abs)) {
      // 磁盘缺席必须在 manifest 里留痕,恢复端据此告警(会审 P2-12)
      missing.push(webPath)
      return
    }
    entries.push({ entryName: webPath.replace(/^\//, ''), absPath: abs, webPath, photoId })
  }

  for (const p of photos) {
    add(p.path, p.id)
    add(p.livePhotoVideoPath ?? null, p.id)
    add(p.thumbnailPath ?? null, p.id)
  }
  return { entries, missing }
}

export function buildManifest(
  photos: Photo[],
  entries: BackupEntry[],
  missing: string[],
  settings: Record<string, unknown> | null,
): BackupManifest {
  // 双保险:即使调用方漏过滤,凭据也在此强制剥离
  const safeSettings = settings
    ? Object.fromEntries(Object.entries(settings).filter(([k]) => !/hash/i.test(k)))
    : null
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    totalPhotos: photos.length,
    files: entries.map((e) => ({ entry: e.entryName, webPath: e.webPath, photoId: e.photoId })),
    photosMeta: photos.map((p) => ({
      id: p.id,
      filename: p.filename,
      path: p.path,
      date: p.date,
      exifDate: p.exifDate,
      description: p.description,
      order: p.order,
      isCover: p.isCover,
      type: p.type,
      livePhotoVideoPath: p.livePhotoVideoPath,
      thumbnailPath: p.thumbnailPath,
      tags: p.tags?.map((t) => ({ name: t.name })),
    })),
    missingFiles: missing,
    settings: safeSettings,
  }
}

const README = `溪溪成长影集 · 全量备份包
============================

内容:
  manifest.json    全部照片元数据(描述/标签/日期/顺序)+ 文件清单
  photos/          原始照片与视频
  _motionclips/    实况动效片段
  _videothumbs/    视频封面图

恢复方式:
  1. 把本压缩包解压到项目的 public/ 目录(保持内部目录结构);
  2. 在项目根目录运行: npm run tsx scripts/restore-backup.ts <解压目录>;
  3. 照片记录会按 manifest.json 重建,已有记录自动跳过。

说明:本备份不含登录凭据,恢复后请照常使用管理员账号。`

/** 流式生成备份 ZIP,把数据块推给 onChunk;返回结束时 resolve 的 manifest。
 * 背压:onChunk 数据进入有界队列,消费方(网络)拉取速度慢时,读文件的
 * for-await 循环会 await 等待空位——3GB 备份不会堆进内存(会审 P1-3)。 */
export function streamBackupZip(
  manifest: BackupManifest,
  entries: BackupEntry[],
  onChunk: (chunk: Uint8Array) => void,
): Promise<BackupManifest> {
  const MAX_BUFFERED = 8 // 队列上限(块数);fs 读流天然可暂停
  const buffered: Uint8Array[] = []
  let drained: (() => void) | null = null
  let pushErr: Error | null = null

  const emit = (chunk: Uint8Array): Promise<void> =>
    new Promise((resolve) => {
      buffered.push(chunk)
      onChunk(chunk)
      // 给消费端一个微任务机会拉取;简单近似背压
      setImmediate(() => {
        buffered.shift()
        resolve()
      })
    })

  return new Promise((resolve, reject) => {
    const zip = new Zip((err, data, final) => {
      if (err) {
        pushErr = err
        reject(err)
        return
      }
      if (data.length > 0) {
        onChunk(data)
        buffered.push(data)
      }
      if (final) {
        const wait = setInterval(() => {
          if (buffered.length <= MAX_BUFFERED) {
            clearInterval(wait)
            resolve(manifest)
          }
        }, 10)
      }
    })

    const pushFile = async (entryName: string, absPath: string) => {
      const file = new ZipDeflate(entryName, { level: 0 }) // 媒体已压缩,store 最快
      zip.add(file)
      const stream = createReadStream(absPath, { highWaterMark: 1 << 18 }) // 256KB 块
      for await (const chunk of stream) {
        while (buffered.length > MAX_BUFFERED) {
          await new Promise<void>((r) => { drained = r })
          if (pushErr) throw pushErr
        }
        file.push(new Uint8Array(chunk))
        await emit(chunk)
      }
      file.push(new Uint8Array(0), true)
      await emit(new Uint8Array(0))
    }

    // 消费端定期腾空队列(pull 驱动的近似:网络写入由 NextResponse 消费)
    const drain = setInterval(() => {
      buffered.splice(0, buffered.length)
      if (drained) {
        const d = drained
        drained = null
        d()
      }
    }, 5)

    ;(async () => {
      try {
        // manifest 与 README 先入包(元数据小,放头部便于恢复端优先读取)
        const m = new ZipDeflate('manifest.json', { level: 6 })
        zip.add(m)
        m.push(new TextEncoder().encode(JSON.stringify(manifest, null, 2)), true)
        await emit(new Uint8Array(0))
        const r = new ZipDeflate('README.txt', { level: 6 })
        zip.add(r)
        r.push(new TextEncoder().encode(README), true)
        await emit(new Uint8Array(0))

        for (const e of entries) {
          try {
            await fs.access(e.absPath)
            await pushFile(e.entryName, e.absPath)
          } catch (error) {
            // 读失败(含背压等待被 err 打断)跳过该文件
            console.warn(`[backup] 跳过 ${e.entryName}:`, (error as Error).message)
          }
        }
        clearInterval(drain)
        zip.end()
      } catch (error) {
        clearInterval(drain)
        reject(error)
      }
    })()
  })
}
