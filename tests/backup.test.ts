import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import path from 'path'
import { promises as fs } from 'fs'
import { unzipSync } from 'fflate'
import {
  collectBackupEntries,
  buildManifest,
  streamBackupZip,
  type BackupEntry,
  type BackupManifest,
} from '@/lib/export/backup'
import { testFixtureAbsDir, testFixturePath } from '@/lib/test-fixtures'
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
    const abs = testFixturePath(f)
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

// ZIP 完整性往返(2026-09-30 新增):
// 此前 streamBackupZip 零覆盖,导致"原始文件字节混入响应体、压缩包无法解压"
// 的 P0 在全绿的测试里溜过去。本组用例把产出喂给真实解压解析器。
describe('streamBackupZip ZIP 完整性', () => {
  const zipOf = async (files: Array<{ entry: string; abs: string }>): Promise<{ zip: Uint8Array; manifest: BackupManifest }> => {
    const parts: Uint8Array[] = []
    const manifest: BackupManifest = {
      version: 1, createdAt: new Date().toISOString(), totalPhotos: 0,
      files: [], photosMeta: [], missingFiles: [], settings: null,
    }
    const entries: BackupEntry[] = files.map((f) => ({ entryName: f.entry, absPath: f.abs, webPath: '/' + f.entry, photoId: null }))
    const done = streamBackupZip(manifest, entries, (chunk) => { parts.push(chunk) })
    const resolved = await done
    const total = parts.reduce((n, c) => n + c.length, 0)
    const joined = new Uint8Array(total)
    let off = 0
    for (const p of parts) { joined.set(p, off); off += p.length }
    return { zip: joined, manifest: resolved }
  }

  it('产出的字节是合法 ZIP:解压得到 manifest/README/媒体且内容一致', async () => {
    const dir = testFixtureAbsDir()
    const a = path.join(dir, 'photos/test-backup-a.jpg')
    const b = path.join(dir, 'photos/test-backup-b.jpg')
    await fs.mkdir(path.dirname(a), { recursive: true })
    await fs.writeFile(a, 'AAA-fixture-bytes')
    await fs.writeFile(b, 'BBB-fixture')

    const { zip } = await zipOf([
      { entry: '__test-fixtures__/photos/test-backup-a.jpg', abs: a },
      { entry: '__test-fixtures__/photos/test-backup-b.jpg', abs: b },
    ])

    // ZIP 魔数 PK\x03\x04 —— 修复前此处是 [ZIP + 原始字节] 交织,解析直接抛错
    expect([zip[0], zip[1], zip[2], zip[3]]).toEqual([0x50, 0x4b, 0x03, 0x04])

    const files = unzipSync(zip)
    expect(Object.keys(files).sort()).toEqual([
      'README.txt',
      '__test-fixtures__/photos/test-backup-a.jpg',
      '__test-fixtures__/photos/test-backup-b.jpg',
      'manifest.json',
    ])
    const dec = new TextDecoder()
    expect(dec.decode(files['__test-fixtures__/photos/test-backup-a.jpg'])).toBe('AAA-fixture-bytes')
    expect(JSON.parse(dec.decode(files['manifest.json'])).version).toBe(1)
  })

  it('响应字节数不应超过原始数据的显著倍数(防原始字节混入)', async () => {
    const dir = testFixtureAbsDir()
    const big = path.join(dir, 'photos/test-backup-big.bin')
    const raw = 'x'.repeat(200_000)
    await fs.mkdir(path.dirname(big), { recursive: true })
    await fs.writeFile(big, raw)
    const { zip } = await zipOf([{ entry: '__test-fixtures__/photos/test-backup-big.bin', abs: big }])
    // store 模式 ZIP 开销仅为元数据级;修复前会是 2 倍(混入原始字节)
    expect(zip.length).toBeLessThan(raw.length * 1.2)
  })

  it('客户端中止(isAborted)时停止生成并 reject', async () => {
    const dir = testFixtureAbsDir()
    const a = path.join(dir, 'photos/test-backup-a.jpg')
    await fs.mkdir(path.dirname(a), { recursive: true })
    await fs.writeFile(a, 'AAA')
    await expect(
      zipOfThenAbort([{ entry: '__test-fixtures__/photos/test-backup-a.jpg', abs: a }]),
    ).rejects.toThrow()
  })
})

async function zipOfThenAbort(files: Array<{ entry: string; abs: string }>): Promise<never> {
  const manifest: BackupManifest = {
    version: 1, createdAt: new Date().toISOString(), totalPhotos: 0,
    files: [], photosMeta: [], missingFiles: [], settings: null,
  }
  const entries: BackupEntry[] = files.map((f) => ({ entryName: f.entry, absPath: f.abs, webPath: '/' + f.entry, photoId: null }))
  return streamBackupZip(manifest, entries, () => undefined, () => true) as Promise<never>
}
