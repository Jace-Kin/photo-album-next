/**
 * 测试夹具清理脚本 —— 幂等，可随时手动执行，也由 `npm test` 的 posttest 自动触发。
 *
 * 清理三类残留：
 *   1. 文件：public/__test-fixtures__/ 整个目录，以及散落在
 *      photos / _motionclips / _videothumbs 下带夹具标记的文件；
 *   2. 数据：Photo 表里被 syncPhotosFromDisk 误收录的夹具行（连带 PhotoTag）；
 *   3. 归档：DeletedPhoto 表里的同名行，否则以后文件再出现会被"恢复"回影集。
 *
 * 用法：npm run purge:test-fixtures
 */
import { promises as fs } from 'fs'
import { readdirSync } from 'fs'
import path from 'path'
import { prisma } from '../lib/db'
import { TEST_FIXTURE_DIR, isTestFixtureName, isTestFixtureWebPath, testFixtureAbsDir } from '../lib/test-fixtures'

const MEDIA_DIRS = ['photos', '_motionclips', '_videothumbs']

async function removeFixtureFiles(): Promise<string[]> {
  const removed: string[] = []

  // 1) 夹具专用目录整棵删除
  const fixtureDir = testFixtureAbsDir()
  if (readdirSync(path.dirname(fixtureDir), { withFileTypes: true }).some((e) => e.isDirectory() && e.name === TEST_FIXTURE_DIR)) {
    await fs.rm(fixtureDir, { recursive: true, force: true })
    removed.push(`public/${TEST_FIXTURE_DIR}/`)
  }

  // 2) 散落的夹具文件（含派生件：xxx.motion.mp4 / 缩略图）
  for (const dir of MEDIA_DIRS) {
    const abs = path.join(process.cwd(), 'public', dir)
    let names: string[]
    try {
      names = readdirSync(abs)
    } catch {
      continue
    }
    for (const name of names) {
      if (!isTestFixtureName(name)) continue
      await fs.rm(path.join(abs, name), { force: true })
      removed.push(`public/${dir}/${name}`)
    }
  }
  return removed
}

async function purgeRows(): Promise<string[]> {
  const removed: string[] = []

  const photos = await prisma.photo.findMany({
    where: { OR: [{ filename: { startsWith: 'test-' } }, { path: { contains: TEST_FIXTURE_DIR } }] },
    select: { id: true, filename: true, path: true, livePhotoVideoPath: true, thumbnailPath: true },
  })
  const hit = photos.filter((p) => isTestFixtureName(p.filename) || isTestFixtureWebPath(p.path) ||
    (p.livePhotoVideoPath ? isTestFixtureWebPath(p.livePhotoVideoPath) : false) ||
    (p.thumbnailPath ? isTestFixtureWebPath(p.thumbnailPath) : false))

  if (hit.length > 0) {
    await prisma.$transaction([
      prisma.photoTag.deleteMany({ where: { photoId: { in: hit.map((p) => p.id) } } }),
      prisma.carouselPhoto.deleteMany({ where: { photoId: { in: hit.map((p) => p.id) } } }),
      prisma.photo.deleteMany({ where: { id: { in: hit.map((p) => p.id) } } }),
    ])
    for (const p of hit) removed.push(`Photo ${p.filename} (${p.path})`)
  }

  // 归档行也要清：否则同名单重新出现时会被 sync 判为"从归档恢复"而重新入影集
  const archived = await prisma.deletedPhoto.findMany({
    where: { OR: [{ filename: { startsWith: 'test-' } }, { path: { contains: TEST_FIXTURE_DIR } }] },
    select: { filename: true, path: true },
  })
  const archivedHit = archived.filter((p) => isTestFixtureName(p.filename) || isTestFixtureWebPath(p.path))
  if (archivedHit.length > 0) {
    await prisma.deletedPhoto.deleteMany({ where: { filename: { in: archivedHit.map((p) => p.filename) } } })
    for (const p of archivedHit) removed.push(`DeletedPhoto ${p.filename} (归档)`)
  }
  return removed
}

async function main() {
  const files = await removeFixtureFiles()
  const rows = await purgeRows()
  await prisma.$disconnect()

  if (files.length === 0 && rows.length === 0) {
    console.log('[purge] 无测试夹具残留，影集数据干净')
    return
  }
  console.log('[purge] 已清理测试夹具：')
  for (const f of files) console.log(`  文件 ${f}`)
  for (const r of rows) console.log(`  数据 ${r}`)
}

main().catch(async (e) => {
  console.error('[purge] 清理失败:', e)
  await prisma.$disconnect().catch(() => {})
  process.exit(1)
})
