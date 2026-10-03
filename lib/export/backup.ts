import { Zip, ZipDeflate } from 'fflate'
import { promises as fs } from 'fs'
import { createReadStream, existsSync } from 'fs'
import { webPathToDiskName, webPathToDiskPath } from '@/lib/utils/disk-path'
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

/** 从照片行推导备份条目(原图/视频 + 实况 + 封面),去重。
 * web 路径含 encodeURI 编码(中文名照片),解析磁盘路径必须经
 * webPathToDiskPath 解码——否则中文名照片被误判"文件缺失"而永远漏拍
 * (2026-09-30 实测 5 张微信图片持续漏拍);ZIP 条目名也用解码后的原始名,
 * 保证恢复落盘后与同步器认的文件名一致。 */
export function collectBackupEntries(
  photos: Photo[],
  _absPathOf?: (webPath: string) => string,
): { entries: BackupEntry[]; missing: string[] } {
  const seen = new Set<string>()
  const entries: BackupEntry[] = []
  const missing: string[] = []

  const add = (webPath: string | null, photoId: string | null) => {
    if (!webPath) return
    const abs = webPathToDiskPath(webPath)
    if (!abs) return // 越界/非法路径,防御性跳过
    // 去重按解码后的磁盘路径(2026-09-30 修复):编码态 webPath 对同一文件
    // 可能有"/photos/a%20b.jpg"与"/photos/a b.jpg"两种写法,按原串去重会
    // 产生重复 ZIP 条目互相覆盖、并把其中一条误记 missing
    if (seen.has(abs)) return
    seen.add(abs)
    if (!existsSync(abs)) {
      // 磁盘缺席必须在 manifest 里留痕,恢复端据此告警(会审 P2-12)
      missing.push(webPath)
      return
    }
    // ZIP 条目用解码后的原始相对路径(photos/微信图片_xxx.jpg)
    const relDir = webPath.includes('/') ? webPath.slice(0, webPath.lastIndexOf('/')) : ''
    const rawName = webPathToDiskName(webPath)
    entries.push({
      entryName: (relDir ? relDir.replace(/^\/+/, '') + '/' : '') + rawName,
      absPath: abs,
      webPath,
      photoId,
    })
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

恢复方式(推荐):
  1. 把本压缩包解压到任意目录(保持内部目录结构);
  2. 在项目根目录运行: npx tsx scripts/restore-backup.ts <解压目录>;
  3. 照片记录按 manifest.json 幂等重建,已有记录/文件自动跳过。

  注意:中文名照片在 ZIP 内未置 UTF-8 标志位,用 Windows 资源管理器手动
  解压可能出现乱码文件名——恢复脚本按 manifest 中的编码路径解码还原,
  不受影响。请优先使用恢复脚本。

手动恢复(不推荐):
  解压后把 photos/ _motionclips/ _videothumbs/ 拷回项目的 public/ 目录,
  并把编码文件名(%XX)解码为原始中文名。

说明:本备份不含登录凭据,恢复后请照常使用管理员账号。`

/** 流式生成备份 ZIP。
 *
 * 背压契约(2026-09-30 重写):onChunk 只接收 **ZIP 字节**(绝不能混入原始文件
 * 字节——那会污染压缩包,解压直接失败)。消费方应返回 Promise,表示"这批数据
 * 何时被取走";生成侧在推下一个文件块前 await 该 Promise,读流天然可暂停,
 * 慢客户端下内存有界。isAborted(通常接请求断开信号)用于中途止停。
 */
export function streamBackupZip(
  manifest: BackupManifest,
  entries: BackupEntry[],
  onChunk: (chunk: Uint8Array) => void | Promise<void>,
  isAborted?: () => boolean,
): Promise<BackupManifest> {
  // 消费链:每次 Zip 回调串接一次 onChunk,生产者 await 它实现真背压
  let chain: Promise<void> = Promise.resolve()
  let aborted = false

  return new Promise((resolve, reject) => {
    const zip = new Zip((err, data, final) => {
      if (err) {
        chain = chain.then(() => { throw err })
        return
      }
      if (data.length > 0) chain = chain.then(() => onChunk(data))
      if (final) chain.then(() => resolve(manifest), reject)
    })

    const pushFile = async (entryName: string, absPath: string) => {
      const file = new ZipDeflate(entryName, { level: 0 }) // 媒体已压缩,store 最快
      zip.add(file)
      const stream = createReadStream(absPath, { highWaterMark: 1 << 18 }) // 256KB 块
      for await (const chunk of stream) {
        // 背压:等消费方把上一批取走再推下一块;断开则立即止停
        await chain
        if (isAborted?.() || aborted) {
          aborted = true
          stream.destroy()
          throw new Error('客户端已断开,备份中止')
        }
        file.push(new Uint8Array(chunk))
      }
      file.push(new Uint8Array(0), true)
    }

    ;(async () => {
      try {
        // manifest 与 README 先入包(元数据小,放头部便于恢复端优先读取)
        const m = new ZipDeflate('manifest.json', { level: 6 })
        zip.add(m)
        m.push(new TextEncoder().encode(JSON.stringify(manifest, null, 2)), true)
        const r = new ZipDeflate('README.txt', { level: 6 })
        zip.add(r)
        r.push(new TextEncoder().encode(README), true)

        for (const e of entries) {
          try {
            await fs.access(e.absPath)
            await pushFile(e.entryName, e.absPath)
          } catch (error) {
            // 读失败跳过该文件;客户端断开则整单中止(不再白读剩余 GB)
            if (aborted) throw error
            console.warn(`[backup] 跳过 ${e.entryName}:`, (error as Error).message)
          }
        }
        await chain
        zip.end()
      } catch (error) {
        reject(error)
      }
    })()
  })
}
