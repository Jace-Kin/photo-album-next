import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import path from 'path'
import { promises as fs } from 'fs'
import { collectBackupEntries, buildManifest, type BackupEntry } from '@/lib/export/backup'
import { testFixtureAbsDir } from '@/lib/test-fixtures'
import type { Photo } from '@/types'

// 全量备份包契约测试

const photo = (over: Partial<Photo> & { id: string }): Photo =>
  ({
    filename: over.id + '.jpg',
    path: '/photos/' + over.id + '.jpg',
    date: new Date('2026-01-01'),
    order: 0,
    isCover: false,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  }) as Photo

// 夹具必须落在 public/__test-fixtures__ 下：
//   1) collectBackupEntries 现在统一经 webPathToDiskPath 解析(public 根 + decode),
//      web 路径需带 __test-fixtures__ 前缀才能落到夹具真实位置;
//   2) public/photos 会被 syncPhotosFromDisk 当真照片收录,夹具绝不能进那里。
// afterAll 就地删除 + tests/global-setup.ts 全局兜底,测试结束不留任何文件。
const FIXTURE_DIR = testFixtureAbsDir()
const FIXTURES = [
  'photos/test-fixture-a.jpg',
  '_motionclips/test-fixture-a.jpg.motion.mp4',
  '_videothumbs/test-fixture-a.jpg',
  'photos/test-fixture-b.jpg',
  'photos/微信图片_fixture.jpg', // 中文名:验证 encodeURI 路径能正确解码回磁盘原名
]
const webOf = (rel: string) => `/__test-fixtures__/${rel}`
// web 路径按生产约定编码(与上传路由/同步器一致),ZIP 条目必须解码回原始名
const encodedWebOf = (rel: string) => `/__test-fixtures__/${rel.split('/').map(encodeURIComponent).join('/')}`

beforeAll(async () => {
  for (const f of FIXTURES) {
    const abs = path.join(FIXTURE_DIR, f)
    await fs.mkdir(path.dirname(abs), { recursive: true })
    await fs.writeFile(abs, 'fixture').catch(() => {})
  }
})
afterAll(async () => {
  await fs.rm(FIXTURE_DIR, { recursive: true, force: true }).catch(() => {})
})

describe('collectBackupEntries', () => {
  it('收集主文件+实况+封面,去重', async () => {
    const photos = [
      photo({ id: 'test-fixture-a', filename: 'test-fixture-a.jpg', path: webOf('photos/test-fixture-a.jpg'), livePhotoVideoPath: webOf('_motionclips/test-fixture-a.jpg.motion.mp4'), thumbnailPath: webOf('_videothumbs/test-fixture-a.jpg') }),
      photo({ id: 'test-fixture-b', filename: 'test-fixture-b.jpg', path: webOf('photos/test-fixture-b.jpg') }),
    ]
    const { entries } = collectBackupEntries(photos)
    const names = entries.map((e) => e.entryName)
    expect(names).toContain('__test-fixtures__/photos/test-fixture-a.jpg')
    expect(names).toContain('__test-fixtures__/_motionclips/test-fixture-a.jpg.motion.mp4')
    expect(names).toContain('__test-fixtures__/_videothumbs/test-fixture-a.jpg')
    expect(names.filter((n) => n === '__test-fixtures__/photos/test-fixture-a.jpg')).toHaveLength(1) // 去重
    expect(entries.every((e: BackupEntry) => e.entryName && !e.entryName.startsWith('/'))).toBe(true)
  })

  it('中文名照片:encodeURI 编码的 web 路径解码回磁盘原名并入包(2026-09-30 修复的漏拍)', () => {
    const web = encodedWebOf('photos/微信图片_fixture.jpg') // /__test-fixtures__/photos/%E5%BE%AE...jpg
    const photos = [photo({ id: 'cn', filename: '微信图片_fixture.jpg', path: web })]
    const { entries, missing } = collectBackupEntries(photos)
    expect(missing).toHaveLength(0) // 修复前这里会被误判"文件缺失"而漏拍
    expect(entries).toHaveLength(1)
    expect(entries[0].entryName).toBe('__test-fixtures__/photos/微信图片_fixture.jpg') // 解码后的原始名
    expect(entries[0].webPath).toBe(web) // manifest 保留编码路径(URL 用)
  })

  it('磁盘缺失的文件记入 missing 而不入 entries', () => {
    const photos = [photo({ id: 'test-fixture-missing', filename: 'missing.jpg', path: webOf('photos/definitely-missing-file.jpg') })]
    const { entries, missing } = collectBackupEntries(photos)
    expect(entries).toHaveLength(0)
    expect(missing).toContain(webOf('photos/definitely-missing-file.jpg'))
  })

  it('越界路径(目录穿越)被拒绝', () => {
    const photos = [photo({ id: 'evil', path: '/../../secrets.txt' })]
    const { entries } = collectBackupEntries(photos)
    expect(entries).toHaveLength(0)
  })
})

describe('buildManifest', () => {
  it('含 photosMeta 详情且不含凭据', () => {
    const photos = [photo({ id: 'a', description: '描述' })]
    const entries: BackupEntry[] = [{ entryName: 'photos/a.jpg', absPath: 'x', webPath: '/photos/a.jpg', photoId: 'a' }]
    const m = buildManifest(photos, entries, [], { adminHash: 'SECRET', welcomeMessage: 'hi' })
    expect(m.version).toBe(1)
    expect(m.photosMeta[0].description).toBe('描述')
    expect(m.settings).not.toHaveProperty('adminHash')
    expect(m.settings).not.toHaveProperty('visitorHash')
    expect(m.settings).toHaveProperty('welcomeMessage', 'hi')
  })
})
