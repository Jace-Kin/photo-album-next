import { describe, it, expect } from 'vitest'
import path from 'path'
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

// 与生产一致的绝对路径解析(守卫校验基于 process.cwd())
const absOf = (web: string) => path.join(process.cwd(), 'public', web)

describe('collectBackupEntries', () => {
  it('收集主文件+实况+封面,去重', () => {
    const photos = [
      photo({ id: 'a', livePhotoVideoPath: '/_motionclips/a.motion.mp4', thumbnailPath: '/_videothumbs/a.jpg' }),
      photo({ id: 'b' }),
    ]
    const { entries } = collectBackupEntries(photos, absOf)
    const names = entries.map((e) => e.entryName)
    expect(names).toContain('photos/a.jpg')
    expect(names).toContain('_motionclips/a.motion.mp4')
    expect(names).toContain('_videothumbs/a.jpg')
    expect(names.filter((n) => n === 'photos/a.jpg')).toHaveLength(1) // 去重
    expect(entries.every((e: BackupEntry) => e.entryName && !e.entryName.startsWith('/'))).toBe(true)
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
