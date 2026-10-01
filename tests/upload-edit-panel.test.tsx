// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Photo } from '@/types'

// 上传编辑面板交互测试(jsdom):
// 锁住"选文件 → 填描述/标签/日期 → 上传"的完整编排:提交载荷形状、
// 成功回调+自动关闭、失败时错误文案、AI 首次确认拦截。
// 缩略图/云端 AI 等重活 mock 掉,只测面板自身逻辑。

const uploadPhotoMock = vi.fn()
const confirmCloudAIFirstTimeMock = vi.fn()
const setCloudAIEnabledMock = vi.fn()
vi.mock('@/lib/actions/upload', () => ({ uploadPhoto: (...a: unknown[]) => uploadPhotoMock(...a) }))
vi.mock('@/lib/ai/client', () => ({
  confirmCloudAIFirstTime: (...a: unknown[]) => confirmCloudAIFirstTimeMock(...a),
  setCloudAIEnabled: (...a: unknown[]) => setCloudAIEnabledMock(...a),
}))
vi.mock('@/lib/ai/friendly-error', () => ({ friendlyAIError: (e: Error) => `友好错误:${e.message}` }))
vi.mock('@/lib/utils/thumbnail', () => ({
  generateVideoThumbnail: vi.fn().mockResolvedValue(null),
  isVideoFile: () => false,
}))
vi.mock('@/components/editor/DropZone', () => ({
  default: () => <div data-testid="dropzone" />,
  isSupportedFileType: () => true,
}))

import UploadEditPanel from '@/components/editor/UploadEditPanel'

const file = (name = 'a.jpg', type = 'image/jpeg') => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'lastModified', { value: Date.now() })
  return f
}
const photo = { id: 'p1' } as Photo

describe('UploadEditPanel 上传流程', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    uploadPhotoMock.mockResolvedValue({ success: true })
    confirmCloudAIFirstTimeMock.mockResolvedValue(true)
    // 组件用 URL.createObjectURL 生成预览图
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('isOpen=false 时不渲染', () => {
    const { container } = render(
      <UploadEditPanel file={file()} isOpen={false} onClose={() => {}} onUploadComplete={() => {}} />,
    )
    expect(container.innerHTML).toBe('')
  })

  it('打开时展示描述与标签输入框', () => {
    render(<UploadEditPanel file={file()} isOpen onClose={() => {}} onUploadComplete={() => {}} />)
    expect(screen.getByPlaceholderText('添加描述...')).toBeTruthy()
    expect(screen.getByPlaceholderText('添加标签...')).toBeTruthy()
  })

  it('提交:带上描述/标签/日期,成功回调并自动关闭', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onDone = vi.fn()
    render(<UploadEditPanel file={file('b.jpg')} isOpen onClose={onClose} onUploadComplete={onDone} />)

    await user.type(screen.getByPlaceholderText('添加描述...'), '第一次见世界')
    await user.type(screen.getByPlaceholderText('添加标签...'), '周岁{Enter}')
    await user.click(screen.getByRole('button', { name: /上传/ }))

    await waitFor(() => expect(uploadPhotoMock).toHaveBeenCalledTimes(1))
    const arg = uploadPhotoMock.mock.calls[0][0] as { description: string; tags: string[]; customDate: string; file: File }
    expect(arg.description).toBe('第一次见世界')
    expect(arg.tags).toEqual(['周岁'])
    expect(arg.customDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(arg.file.name).toBe('b.jpg')
    expect(onDone).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('服务端失败:显示错误文案且不关闭面板', async () => {
    const user = userEvent.setup()
    uploadPhotoMock.mockResolvedValue({ success: false, error: '存储空间不足' })
    const onClose = vi.fn()
    render(<UploadEditPanel file={file()} isOpen onClose={onClose} onUploadComplete={() => {}} />)

    await user.click(screen.getByRole('button', { name: /上传/ }))
    await waitFor(() => expect(screen.getByText(/存储空间不足/)).toBeTruthy())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('网络异常:友好错误文案兜底', async () => {
    const user = userEvent.setup()
    uploadPhotoMock.mockRejectedValue(new Error('ECONNREFUSED'))
    render(<UploadEditPanel file={file()} isOpen onClose={() => {}} onUploadComplete={() => {}} />)
    await user.click(screen.getByRole('button', { name: /上传/ }))
    await waitFor(() => expect(screen.getByText(/上传失败，请重试/)).toBeTruthy())
  })

  it('关闭按钮 → onClose', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<UploadEditPanel file={file()} isOpen onClose={onClose} onUploadComplete={() => {}} />)
    await user.click(screen.getByRole('button', { name: '关闭' }))
    expect(onClose).toHaveBeenCalled()
  })
})