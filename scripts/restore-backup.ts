/**
 * 备份恢复脚本:读取备份包的 manifest.json,把媒体文件拷回 public/,
 * 并按清单重建 Photo 记录(已存在的 filename 跳过,不覆盖现有数据)。
 *
 * 用法:
 *   解压备份包到任意目录(保持内部结构),然后:
 *   npx tsx scripts/restore-backup.ts <解压目录>
 *
 * 注意:
 * - 恢复前建议先备份数据库(prisma/dev.db);
 * - 本脚本幂等:重复运行只补缺失的记录与文件。
 */
import { promises as fs } from 'fs'
import { existsSync } from 'fs'
import path from 'path'
import { prisma } from '../lib/db'
import { webPathToDiskPath } from '../lib/utils/disk-path'

interface Manifest {
  version: number
  createdAt: string
  totalPhotos: number
  files: Array<{ entry: string; webPath: string | null; photoId: string | null }>
  missingFiles: string[]
  settings: Record<string, unknown> | null
}

async function main() {
  const backupDir = process.argv[2]
  if (!backupDir) {
    console.error('用法: npx tsx scripts/restore-backup.ts <解压目录>')
    process.exit(1)
  }
  const manifestPath = path.join(backupDir, 'manifest.json')
  if (!existsSync(manifestPath)) {
    console.error(`未找到 ${manifestPath},请确认解压目录`)
    process.exit(1)
  }

  const manifest: Manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'))
  process.stdout.write(`备份生成于 ${manifest.createdAt},共 ${manifest.totalPhotos} 条记录、${manifest.files.length} 个文件\n`)
  if (manifest.missingFiles.length > 0) {
    console.warn(`注意:备份时已有 ${manifest.missingFiles.length} 个文件缺失(记录在 manifest.missingFiles)`)
  }

  // 1. 拷贝媒体文件到 public/
  // 原子落盘(先写 .tmp 再 rename):中断留下的半截文件不会冒充完整文件;
  // 已存在但大小不一致(上次中断的截断文件)也会重拷覆盖(会审 P2-13)
  let copied = 0
  let repaired = 0
  for (const f of manifest.files) {
    if (!f.webPath) continue
    // web 路径含 encodeURI 编码(中文名照片),落盘目标必须解码还原为原始文件名,
    // 否则会写出 %E5%BE%AE 字面名文件,与同步器认的文件名对不上(2026-09-30 修复)
    const dest = webPathToDiskPath(f.webPath)
    if (!dest) {
      console.warn(`清单路径非法,跳过: ${f.webPath}`)
      continue
    }
    const src = path.join(backupDir, f.entry)
    if (!existsSync(src)) {
      console.warn(`备份包内缺失: ${f.entry}`)
      continue
    }
    const srcSize = (await fs.stat(src)).size
    const destSize = existsSync(dest) ? (await fs.stat(dest)).size : -1
    if (destSize === srcSize) continue // 完整一致,跳过
    if (destSize >= 0) repaired++
    await fs.mkdir(path.dirname(dest), { recursive: true })
    const tmp = dest + '.restoring'
    await fs.copyFile(src, tmp)
    await fs.rename(tmp, dest)
    copied++
  }
  console.log(`媒体文件: 拷贝 ${copied} 个(其中修复残缺 ${repaired} 个,其余已存在且完整)`)

  // 2. 重建 Photo 记录(按 filename 幂等)
  const photoFiles = manifest.files.filter((f) => f.photoId)
  const idToRecord = new Map<string, Manifest['files'][number]>()
  // manifest 只有 photoId->文件映射;记录详情需要从备份包的 photos 元数据取。
  // v1 清单按文件粒度:同一 photoId 的 path 即主文件,其余为附属文件。
  for (const f of photoFiles) idToRecord.set(f.photoId!, f)

  const existing = new Set(
    (await prisma.photo.findMany({ select: { filename: true } })).map((r) => r.filename),
  )
  console.log(`数据库现有 ${existing.size} 条记录;清单涉及 ${idToRecord.size} 个 photoId`)

  // 完整记录重建需要元数据详情;manifest v1 的 files 不含描述/标签等字段。
  // 这些字段在备份包的 settings 同级没有——v1 设计:元数据详情内嵌在 manifest.photosMeta(若存在)。
  const meta = (manifest as unknown as { photosMeta?: Array<Record<string, unknown>> }).photosMeta
  if (!meta || meta.length === 0) {
    console.log('清单未含 photosMeta 详情(旧版备份),媒体文件已恢复;记录请通过页面上传或联系管理员补录。')
  } else {
    let created = 0
    for (const m of meta) {
      const filename = m.filename as string
      if (!filename || existing.has(filename)) continue
      await prisma.photo.create({
        data: {
          filename,
          path: m.path as string,
          date: new Date(m.date as string),
          exifDate: m.exifDate ? new Date(m.exifDate as string) : null,
          description: (m.description as string) || null,
          order: (m.order as number) ?? 0,
          isCover: (m.isCover as boolean) ?? false,
          type: (m.type as string) || 'image',
          livePhotoVideoPath: (m.livePhotoVideoPath as string) || null,
          thumbnailPath: (m.thumbnailPath as string) || null,
          tags: {
            create: await Promise.all(
              ((m.tags as Array<{ name: string }>) || []).map(async (t) => ({
                tag: { connectOrCreate: { where: { name: t.name }, create: { name: t.name } } },
              })),
            ),
          },
        },
      })
      created++
    }
    console.log(`重建记录: 新建 ${created} 条(其余已存在)`)

    // 回填非凭据设置(欢迎语等;凭据在备份端已剥离,不会出现在这里)
    if (manifest.settings && Object.keys(manifest.settings).length > 0) {
      const { id: _id, updatedAt: _u, ...rest } = manifest.settings as Record<string, unknown>
      const safe = Object.fromEntries(Object.entries(rest).filter(([k]) => !/hash/i.test(k)))
      if (Object.keys(safe).length > 0) {
        await prisma.settings.upsert({
          where: { id: 'default' },
          update: safe,
          create: { id: 'default', ...safe },
        })
        process.stdout.write(`设置回填: ${Object.keys(safe).join(', ')}\n`)
      }
    }
  }

  console.log('恢复完成。')
}

main()
  .catch((e) => {
    console.error('恢复失败:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
