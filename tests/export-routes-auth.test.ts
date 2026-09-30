import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

// 导出路由鉴权集成测试:四个导出端点都承载私密照片(描述/元数据/原图),
// 必须在"非管理员"时被 requireAdmin 拒绝——纯逻辑单测覆盖不到这层,
// 这里直接调用路由 handler 验证守卫顺序(鉴权先于业务逻辑)。

const mockRequireAdmin = vi.fn()
vi.mock('@/lib/auth', () => ({
  requireAdmin: (req: Request) => mockRequireAdmin(req),
}))

vi.mock('@/lib/db', () => ({
  prisma: {
    photo: { findMany: vi.fn().mockResolvedValue([]) },
    settings: { findUnique: vi.fn().mockResolvedValue(null) },
    tag: { findMany: vi.fn().mockResolvedValue([]) },
  },
}))

vi.mock('@/lib/services/carousel', () => ({
  getCarouselItems: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/lib/services/photos', () => ({
  getAllPhotos: vi.fn().mockResolvedValue([]),
}))

function fakeRequest(url = 'http://localhost/api/export/album', body?: unknown): NextRequest {
  return {
    url,
    method: body ? 'POST' : 'GET',
    json: async () => body ?? {},
    headers: new Headers(),
  } as unknown as NextRequest
}

describe('导出路由鉴权守卫', () => {
  beforeEach(() => {
    mockRequireAdmin.mockReset()
  })

  it('album/book/backup: 鉴权失败时拒绝,且不触碰数据库', async () => {
    mockRequireAdmin.mockReturnValue({ ok: false, status: 401, error: '需要管理员登录' })
    const { prisma } = await import('@/lib/db')

    const album = await import('@/app/api/export/album/route')
    const albumRes = await album.POST(fakeRequest('http://localhost/api/export/album', { ids: ['x'] }))
    expect(albumRes.status).toBe(401)

    const book = await import('@/app/api/export/book/route')
    const bookRes = await book.POST(fakeRequest('http://localhost/api/export/book', { ids: ['x'] }))
    expect(bookRes.status).toBe(401)

    const backup = await import('@/app/api/export/backup/route')
    const backupRes = await backup.POST(fakeRequest('http://localhost/api/export/backup', {}))
    expect(backupRes.status).toBe(401)

    // 鉴权在先:业务查询一次都不该发生
    expect(prisma.photo.findMany).not.toHaveBeenCalled()
  })

  it('video 启动与查询端点: 鉴权失败时拒绝', async () => {
    mockRequireAdmin.mockReturnValue({ ok: false, status: 403, error: '访问者账号无编辑权限' })
    const video = await import('@/app/api/export/video/route')
    const startRes = await video.POST(fakeRequest('http://localhost/api/export/video', { ids: ['x'] }))
    expect(startRes.status).toBe(403)
    const statusRes = await video.GET(fakeRequest('http://localhost/api/export/video?job=v_1'))
    expect(statusRes.status).toBe(403)
    const dlRes = await video.GET(fakeRequest('http://localhost/api/export/video?job=v_1&download=1'))
    expect(dlRes.status).toBe(403)
  })

  it('network(隧道状态): 鉴权失败时拒绝,不再匿名暴露隧道 URL', async () => {
    mockRequireAdmin.mockReturnValue({ ok: false, status: 401, error: '需要管理员登录' })
    const net = await import('@/app/api/network/route')
    const res = await net.GET(fakeRequest('http://localhost/api/network'))
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.url).toBeNull()
  })

  it('album: 鉴权通过但 ids 为空时 400', async () => {
    mockRequireAdmin.mockReturnValue({ ok: true })
    const album = await import('@/app/api/export/album/route')
    const res = await album.POST(fakeRequest('http://localhost/api/export/album', { ids: [] }))
    expect(res.status).toBe(400)
  })
})
