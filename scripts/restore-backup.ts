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
  console.log(`备份生成于 ${manifest.createdAt},共 ${manifest.totalPhotos} 条记录、${manifest.files.length} 个文件`)
  if (manifest.missingFiles.length > 0) {
    console.warn(`注意:备份时已有 ${manifest.missingFiles.length} 个文件缺失(记录在 manifest.missingFiles)`)
  }

  // 1. 拷贝媒体文件到 public/
  let copied = 0
  for (const f of manifest.files) {
    if (!f.webPath) continue
    const dest = path.join(process.cwd(), 'public', f.webPath)
    const src = path.join(backupDir, f.entry)
    if (!existsSync(src)) {
      console.warn(`备份包内缺失: ${f.entry}`)
      continue
    }
    if (existsSync(dest)) continue // 已存在不覆盖
    await fs.mkdir(path.dirname(dest), { recursive: true })
    await fs.copyFile(src, dest)
    copied++
  }
  console.log(`媒体文件: 拷贝 ${copied} 个(其余已存在)`)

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
  }

  console.log('恢复完成。')
}

main()
  .catch((e) => {
    console.error('恢复失败:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
