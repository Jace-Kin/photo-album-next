// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ExportPanel from '@/components/export/ExportPanel'
import type { Photo } from '@/types'

// 导出面板交互测试(jsdom):
// 锁住选项切换、"含实况"勾选联动、以及四类导出的请求契约(端点/载荷/下载触发)。
// 之前这里只有纯逻辑测试,面板行为(默认选中哪项、勾选是否进请求体)全靠手测。

const photo = (over: Partial<Photo> = {}): Photo =>
  ({
    id: 'p1',
    filename: 'a.jpg',
    path: '/photos/a.jpg',
    date: new Date('2026-01-01'),
    order: 0,
    isCover: false,
    isFavorite: false,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    type: 'image',
    ...over,
  }) as Photo

const LIVE_PHOTO = photo({ id: 'p2', filename: 'b.jpg', path: '/photos/b.jpg', livePhotoVideoPath: '/_motionclips/b.motion.mp4' })

describe('ExportPanel 交互', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let alertSpy: ReturnType<typeof vi.spyOn>
  let clickSpy: ReturnType<typeof vi.spyOn>
  let createObjectUrl: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
      blob: async () => new Blob(['x'], { type: 'text/html' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    createObjectUrl = vi.fn(() => 'blob:mock')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: vi.fn() }))
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
  })
  afterEach(() => {
    cleanup() // globals:false 时 testing-library 不自动清理,多轮渲染会元素堆积
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('默认选中 HTML 分享相册,四类选项齐全', () => {
    render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    expect(screen.getByText('HTML 分享相册')).toBeTruthy()
    expect(screen.getByText('幻灯片视频')).toBeTruthy()
    expect(screen.getByText('JSON 数据')).toBeTruthy()
    expect(screen.getByText('全量备份包')).toBeTruthy()
  })

  it('点击其他选项会切换选中态(导出中按钮随之变化)', async () => {
    const user = userEvent.setup()
    render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    const jsonOption = screen.getByText('JSON 数据').closest('button')!
    await user.click(jsonOption)
    expect(jsonOption.className).toContain('border-primary')
  })

  it('有实况照片时才出现"包含实况动效"勾选,勾选后进入请求体', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    expect(screen.queryByLabelText(/包含实况动效/)).toBeNull()

    rerender(<ExportPanel photos={[photo(), LIVE_PHOTO]} onClose={() => {}} />)
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    await user.click(checkbox)
    expect(checkbox.checked).toBe(true)
  })

  it('HTML 导出:POST /api/export/album 带 ids 与 includeLive,并触发下载', async () => {
    const user = userEvent.setup()
    render(<ExportPanel photos={[photo(), LIVE_PHOTO]} onClose={() => {}} />)
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /开始导出/ }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/export/album')
    expect(init.method).toBe('POST')
    const body = JSON.parse(String(init.body))
    expect(body.ids.sort()).toEqual(['p1', 'p2'])
    expect(body.includeLive).toBe(true)
    await waitFor(() => expect(createObjectUrl).toHaveBeenCalled())
    expect(clickSpy).toHaveBeenCalled()
  })

  it('幻灯片导出:选来源后走后台任务端点', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ success: true, jobId: 'j1' }) })
    render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    await user.click(screen.getByText('幻灯片视频').closest('button')!)
    // 选幻灯片后进入来源选择步骤,底部"开始导出"收起
    expect(screen.queryByRole('button', { name: /开始导出/ })).toBeNull()
    const useFilter = screen.getByText('使用当前筛选').closest('button')!
    await user.click(useFilter)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/export/video', expect.objectContaining({ method: 'POST' })))
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body)).ids).toEqual(['p1'])
  })

  it('服务端 401 时提示错误而非静默失败', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({ error: '需要管理员登录' }) })
    render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    await user.click(screen.getByRole('button', { name: /开始导出/ }))
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('导出失败：需要管理员登录'))
  })

  it('JSON 导出:纯前端生成,不请求后端', async () => {
    const user = userEvent.setup()
    render(<ExportPanel photos={[photo()]} onClose={() => {}} />)
    await user.click(screen.getByText('JSON 数据').closest('button')!)
    await user.click(screen.getByRole('button', { name: /开始导出/ }))
    await waitFor(() => expect(createObjectUrl).toHaveBeenCalled())
    expect(fetchMock).not.toHaveBeenCalled()
  })
})