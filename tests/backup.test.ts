import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { promises as fs } from 'fs'
import { collectBackupEntries, buildManifest, type BackupEntry } from '@/lib/export/backup'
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

// 与生产一致的绝对路径解析(守卫校验基于 process.cwd());
// collectBackupEntries 会做 existsSync,fixture 文件真实创建
const PUBLIC_DIR = path.join(process.cwd(), 'public')
const FIXTURES = [
  'photos/test-backup-a.jpg',
  '_motionclips/test-backup-a.jpg.motion.mp4',
  '_videothumbs/test-backup-a.jpg',
  'photos/test-backup-b.jpg',
]
beforeAll(async () => {
  for (const f of FIXTURES) {
    const abs = path.join(PUBLIC_DIR, f)
    await fs.mkdir(path.dirname(abs), { recursive: true })
    await fs.writeFile(abs, 'fixture').catch(() => {})
  }
})
const absOf = (web: string) => path.join(PUBLIC_DIR, web)

describe('collectBackupEntries', () => {
  it('收集主文件+实况+封面,去重', async () => {
    const photos = [
      photo({ id: 'test-backup-a', filename: 'test-backup-a.jpg', path: '/photos/test-backup-a.jpg', livePhotoVideoPath: '/_motionclips/test-backup-a.jpg.motion.mp4', thumbnailPath: '/_videothumbs/test-backup-a.jpg' }),
      photo({ id: 'test-backup-b', filename: 'test-backup-b.jpg', path: '/photos/test-backup-b.jpg' }),
    ]
    const { entries } = collectBackupEntries(photos, absOf)
    const names = entries.map((e) => e.entryName)
    expect(names).toContain('photos/test-backup-a.jpg')
    expect(names).toContain('_motionclips/test-backup-a.jpg.motion.mp4')
    expect(names).toContain('_videothumbs/test-backup-a.jpg')
    expect(names.filter((n) => n === 'photos/test-backup-a.jpg')).toHaveLength(1) // 去重
    expect(entries.every((e: BackupEntry) => e.entryName && !e.entryName.startsWith('/'))).toBe(true)
  })

  it('磁盘缺失的文件记入 missing 而不入 entries', () => {
    const photos = [photo({ id: 'test-backup-missing', filename: 'missing.jpg', path: '/photos/definitely-missing-file.jpg' })]
    const { entries, missing } = collectBackupEntries(photos, absOf)
    expect(entries).toHaveLength(0)
    expect(missing).toContain('/photos/definitely-missing-file.jpg')
  })

  it('越界路径(目录穿越)被拒绝', () => {
    const photos = [photo({ id: 'evil', path: '/../../secrets.txt' })]
    const { entries } = collectBackupEntries(photos, absOf)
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
