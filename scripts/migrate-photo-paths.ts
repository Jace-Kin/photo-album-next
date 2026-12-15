// 一次性数据迁移:把已入库 Photo.path 中的未编码中文/空格文件名改为 percent-encoded。
// 背景:next/image 的 url 查询参数必须是 percent-encoded,否则 /_next/image 返回 400,
// 中文文件名的照片(如「微信图片_20260927….jpg」)在影集页加载失败。
// 编码后的 path 对纯 ASCII 文件名是 no-op,所以可以安全地对全表跑。
//
// 加固(2026-09-30):
//   - 默认【试运行】只报告不写库,加 --apply 才真正执行(数据迁移防手滑);
//   - 写入前用 webPathToDiskPath 解码校验目标文件真实存在,不存在则跳过并告警,
//     避免把 path 改成指向空文件的死链(判定逻辑与备份/恢复共用同一入口,不漂移);
//   - 一并规整 thumbnailPath / livePhotoVideoPath(当前均为 ASCII,no-op,防将来)。
//
// 用法:
//   npx tsx scripts/migrate-photo-paths.ts          # 试运行(只报告)
//   npx tsx scripts/migrate-photo-paths.ts --apply   # 真正执行
import { prisma } from '@/lib/db'
import { webPathToDiskPath } from '@/lib/utils/disk-path'
import { existsSync } from 'fs'

const APPLY = process.argv.includes('--apply')

function toWebPath(filename: string): string {
  return '/photos/' + encodeURI(filename)
}

type Field = 'path' | 'thumbnailPath' | 'livePhotoVideoPath'

async function main() {
  const photos = await prisma.photo.findMany({
    select: { id: true, filename: true, path: true, thumbnailPath: true, livePhotoVideoPath: true },
  })

  let changed = 0
  let skippedMissing = 0
  for (const p of photos) {
    const updates: Partial<Record<Field, string>> = {}

    // 主文件:按 filename 推导规范路径(与上传路由/同步器同一约定)
    const next = toWebPath(p.filename)
    if (p.path !== next) {
      updates.path = next
    }
    // 附属路径:若含非 ASCII,同样转编码(当前 ASCII 数据全部 no-op)
    for (const f of ['thumbnailPath', 'livePhotoVideoPath'] as Field[]) {
      const cur = p[f]
      if (cur && !cur.startsWith('/')) continue
      if (cur && cur !== encodeURI(cur)) updates[f] = encodeURI(cur)
    }

    if (Object.keys(updates).length === 0) continue

    // 写入前验证:更新后的主路径解码后必须命中真实文件
    const targetPath = updates.path ?? p.path
    const abs = webPathToDiskPath(targetPath)
    if (!abs || !existsSync(abs)) {
      skippedMissing++
      console.warn('  跳过(解码后文件不存在):', p.filename, '->', targetPath)
      continue
    }

    if (APPLY) {
      await prisma.photo.update({ where: { id: p.id }, data: updates })
      console.log('  修正:', p.path, '->', (updates.path ?? p.path))
    } else {
      console.log('  [试运行] 将修正:', p.id, p.path, '->', (updates.path ?? p.path))
    }
    changed++
  }

  const mode = APPLY ? '已执行' : '试运行(加 --apply 执行)'
  process.stdout.write(`迁移${mode}: 共 ${photos.length} 张,需修正 ${changed} 张,因文件缺失跳过 ${skippedMissing} 张\n`)
  await prisma.$disconnect()
}

main().catch(async (e) => {
  console.error('迁移失败:', e)
  await prisma.$disconnect()
  process.exit(1)
})