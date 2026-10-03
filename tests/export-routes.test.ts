// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { promises as fs } from 'fs'
import path from 'path'
import { testFixtureAbsDir } from '@/lib/test-fixtures'

// 导出路由路径解析回归测试(2026-09-30 实机走查发现):
// 三个导出路由曾用 path.join(public, webPath) 解析磁盘路径,而 webPath 里的
// 中文名是 percent-encoded 形态 -> fs.access 判"文件缺失" -> 中文名照片被
// 【静默跳过】(分享相册/PDF/幻灯片都丢图)。这里逐路由锁定:给定编码路径,
// 路由交给生成器的 absPathOf 必须能命中磁盘真实文件。

const mockRequireAdmin = vi.fn().mockReturnValue({ ok: true })
vi.mock('@/lib/auth', () => ({ requireAdmin: () => mockRequireAdmin() }))

const findManyMock = vi.fn().mockResolvedValue([])
vi.mock('@/lib/db', () => ({
  prisma: {
    photo: { findMany: () => findManyMock() },
    settings: { findUnique: vi.fn().mockResolvedValue(null) },
    tag: { findMany: vi.fn().mockResolvedValue([]) },
  },
}))
vi.mock('@/lib/services/carousel', () => ({ getCarouselItems: vi.fn().mockResolvedValue([]) }))
vi.mock('@/lib/services/photos', () => ({ getAllPhotos: vi.fn().mockResolvedValue([]) }))

// 生成器只用来捕获路由传入的 absPathOf,不真的干活
const capturedAbsPathOf = { fn: null as null | ((webPath: string) => string) }
vi.mock('@/lib/export/share-album', () => ({
  generateShareAlbum: async (_p: unknown, absPathOf: (w: string) => string) => {
    capturedAbsPathOf.fn = absPathOf
    return { html: '<html></html>', skipped: 0 }
  },
}))
vi.mock('@/lib/export/photo-book', () => ({
  generatePhotoBook: async (_p: unknown, absPathOf: (w: string) => string) => {
    capturedAbsPathOf.fn = absPathOf
    return Buffer.from('%PDF-1.4')
  },
}))
vi.mock('@/lib/export/slideshow', () => ({
  SLIDESHOW: { MAX_PHOTOS: 250, PER_PHOTO: 3 },
  normalizeImages: async (_p: unknown, absPathOf: (w: string) => string) => {
    capturedAbsPathOf.fn = absPathOf
    return []
  },
  encodeSlideshow: async () => ({ totalSec: 1, actualSec: 1 }),
  estimateDurationSec: () => 1,
  resolvePerPhoto: () => 3,
}))

const req = (body: unknown, url = 'http://localhost/api/export/x'): Request =>
  ({ url, method: 'POST', json: async () => body, headers: new Headers() }) as unknown as Request

describe('导出路由:web 路径必须解码成磁盘真实路径', () => {
  beforeEach(() => { capturedAbsPathOf.fn = null })

  it('album/book/video 三路由对编码中文名路径均解析到真实文件', async () => {
    const dir = testFixtureAbsDir()
    const name = '微信图片_fixture.jpg'
    const rel = path.join('__test-fixtures__', 'photos', name)
    const abs = path.join(dir, 'photos', name)
    await fs.mkdir(path.dirname(abs), { recursive: true })
    await fs.writeFile(abs, 'fixture-bytes')
    // 库里的 path 是编码形态(与上传路由一致)
    const webPath = '/__test-fixtures__/photos/' + encodeURIComponent(name)
    findManyMock.mockResolvedValue([{ id: 'p1', type: 'image', path: webPath, date: new Date(), exifDate: null, order: 0, filename: name, description: null, thumbnailPath: null, livePhotoVideoPath: null }])

    const album = await import('@/app/api/export/album/route')
    await album.POST(req({ ids: ['p1'] }) as never)
    const albumHit = capturedAbsPathOf.fn!(webPath)
    expect(albumHit).toBe(abs)

    const book = await import('@/app/api/export/book/route')
    await book.POST(req({ ids: ['p1'] }) as never)
    expect(capturedAbsPathOf.fn!(webPath)).toBe(abs)

    const video = await import('@/app/api/export/video/route')
    await video.POST(req({ ids: ['p1'] }) as never)
    expect(capturedAbsPathOf.fn!(webPath)).toBe(abs)

    // 三路由解析结果一致且文件真实存在
    await expect(fs.stat(albumHit)).resolves.toBeTruthy()
  })
})