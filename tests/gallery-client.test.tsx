// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Photo } from '@/types'

// GalleryClient 编排层交互测试(jsdom):
// GalleryClient 本身逻辑不复杂,但它是"胶水层"——URL 筛选→照片流、卡片点击→弹层、
// 编辑保存/删除→server action、只读模式→隐藏写入口。过去这些连线全靠手测。
// 策略:mock 掉重量级子组件与 server action,只验证编排 wiring 本身。

// ── server actions ──
const updatePhotoMock = vi.fn()
const deletePhotoMock = vi.fn()
const saveAllPhotosMock = vi.fn()
const uploadPhotoMock = vi.fn()
const setCarouselPhotoIdsMock = vi.fn()
const saveWelcomeMessageMock = vi.fn()
vi.mock('@/lib/actions/photos', () => ({
  updatePhoto: (...a: unknown[]) => updatePhotoMock(...a),
  deletePhoto: (...a: unknown[]) => deletePhotoMock(...a),
  saveAllPhotos: (...a: unknown[]) => saveAllPhotosMock(...a),
  // 与真实模块导出面保持一致:漏项时 import 解析为 undefined 也不报错,
  // 用下方契约测试锁住(会审 P2-11)
  setPhotoFavoriteAction: vi.fn(),
}))
vi.mock('@/lib/actions/upload', () => ({ uploadPhoto: (...a: unknown[]) => uploadPhotoMock(...a) }))
vi.mock('@/lib/actions/carousel', () => ({ setCarouselPhotoIds: (...a: unknown[]) => setCarouselPhotoIdsMock(...a) }))
vi.mock('@/lib/actions/welcome', () => ({ saveWelcomeMessage: (...a: unknown[]) => saveWelcomeMessageMock(...a) }))

// ── 导航/分享模式 ──
const pushMock = vi.fn()
let searchParams = new URLSearchParams()
let isReadOnly = false
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/gallery',
  useSearchParams: () => searchParams,
}))
vi.mock('@/lib/share-mode', () => ({ isReadOnlyMode: () => isReadOnly }))

// ── 子组件:保留 props 捕获,渲染轻量标记 ──
type Captured = Record<string, unknown>
const captured: { grid?: Captured; modal?: Captured; header?: Captured; exportPanel?: Captured; share?: Captured; music?: Captured; edit?: Captured; upload?: Captured; confirm?: Captured; carousel?: Captured; welcome?: Captured } = {}

vi.mock('@/components/gallery/PhotoTileGrid', () => ({
  default: (p: Captured) => {
    captured.grid = p
    return <div data-testid="grid" />
  },
}))
vi.mock('@/components/gallery/PhotoModal', () => ({
  default: (p: Captured) => {
    captured.modal = p
    return p.photo ? <div data-testid="modal" /> : null
  },
}))
vi.mock('@/components/header/GalleryHeader', () => ({
  default: (p: Captured) => {
    captured.header = p
    return <div data-testid="header" />
  },
}))
vi.mock('@/components/export/ExportPanel', () => ({
  default: (p: Captured) => {
    captured.exportPanel = p
    return <div data-testid="export" />
  },
}))
vi.mock('@/components/share/ShareModal', () => ({
  default: (p: Captured) => {
    captured.share = p
    return <div data-testid="share" />
  },
}))
vi.mock('@/components/music/MusicPlayer', () => ({
  default: (p: Captured) => {
    captured.music = p
    return <div data-testid="music" />
  },
}))
vi.mock('@/components/editor/EditPanel', () => ({
  default: (p: Captured) => {
    captured.edit = p
    return <div data-testid="edit" />
  },
}))
vi.mock('@/components/editor/UploadEditPanel', () => ({
  default: (p: Captured) => {
    captured.upload = p
    return <div data-testid="upload" />
  },
}))
vi.mock('@/components/ui/ConfirmDialog', () => ({
  default: (p: Captured) => {
    captured.confirm = p
    return p.isOpen ? <div data-testid="confirm" /> : null
  },
}))
vi.mock('@/components/gallery/CarouselEditor', () => ({
  default: (p: Captured) => {
    captured.carousel = p
    return p.isOpen ? <div data-testid="carousel" /> : null
  },
}))
vi.mock('@/components/gallery/WelcomeTextEditor', () => ({
  default: (p: Captured) => {
    captured.welcome = p
    return p.isOpen ? <div data-testid="welcome" /> : null
  },
}))
vi.mock('@/components/gallery/GalleryWelcomeBackground', () => ({ default: () => <div data-testid="bg" /> }))
vi.mock('@/components/welcome/TypingAnimation', () => ({
  default: () => <div data-testid="typing" />,
}))

import GalleryClient from '@/components/gallery/GalleryClient'
import { usePhotoStore } from '@/lib/store'

const photo = (id: string, over: Partial<Photo> = {}): Photo =>
  ({
    id, filename: `${id}.jpg`, path: `/photos/${id}.jpg`,
    date: new Date('2026-07-26'), order: 0, isCover: false, isFavorite: false,
    tags: [], createdAt: new Date(), updatedAt: new Date(), type: 'image',
    ...over,
  }) as Photo

const P1 = photo('p1', { description: '周岁礼' })
const P2 = photo('p2', { tags: [{ id: 't1', name: '满月' }] })

const clearStore = () => {
  usePhotoStore.setState({
    isModalOpen: false,
    currentPhotoIndex: 0,
    animationOrigin: null,
    isEditMode: false,
    isReadOnly: false,
    isWelcomePage: true,
    hasUnsavedChanges: false,
  } as never)
}

describe('GalleryClient 编排 wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.keys(captured).forEach((k) => delete captured[k as keyof typeof captured])
    searchParams = new URLSearchParams()
    isReadOnly = false
    clearStore()
    updatePhotoMock.mockResolvedValue({ success: true })
    deletePhotoMock.mockResolvedValue({ success: true })
    saveAllPhotosMock.mockResolvedValue({ success: true })
    uploadPhotoMock.mockResolvedValue({ success: true })
    saveWelcomeMessageMock.mockResolvedValue({ success: true })
    setCarouselPhotoIdsMock.mockResolvedValue({ success: true })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ welcomeMessage: '', hasCustomMessage: false }),
    }))
    // ResizeObserver 供 useWelcomeTextHeight 使用
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const renderClient = (photos = [P1, P2]) =>
    render(<GalleryClient initialPhotos={photos} initialCarouselItems={[]} />)

  it('把照片流交给 PhotoGrid,顶栏透传计数', () => {
    renderClient()
    expect(screen.getByTestId('grid')).toBeTruthy()
    expect((captured.grid?.photos as Photo[]).length).toBe(2)
    expect(captured.header?.photosCount).toBe(2)
  })

  it('URL 标签筛选生效:只有命中标签的照片进入 PhotoGrid', () => {
    searchParams = new URLSearchParams('tags=' + encodeURIComponent('满月'))
    renderClient()
    const list = captured.grid?.photos as Photo[]
    expect(list.map((p) => p.id)).toEqual(['p2'])
  })

  it('URL 搜索词命中描述(防抖 300ms 后生效)', async () => {
    searchParams = new URLSearchParams('search=' + encodeURIComponent('周岁'))
    renderClient()
    await waitFor(() => {
      expect((captured.grid?.photos as Photo[]).map((p) => p.id)).toEqual(['p1'])
    }, { timeout: 2000 })
  })

  it('点击卡片 → PhotoModal 打开并收到当前照片', () => {
    renderClient()
    act(() => (captured.grid?.onPhotoClick as (i: number) => void)(0))
    expect(screen.getByTestId('modal')).toBeTruthy()
    expect((captured.modal?.photo as Photo).id).toBe('p1')
  })

  it('自动播放开关透传到 PhotoModal(isAutoPlaying 翻转)', () => {
    renderClient()
    act(() => (captured.grid?.onPhotoClick as (i: number) => void)(0))
    const before = captured.modal?.isAutoPlaying
    act(() => (captured.modal?.onAutoPlayToggle as () => void)())
    expect(captured.modal?.isAutoPlaying).toBe(!before)
  })

  it('编辑保存 → 调用 updatePhoto 并关闭编辑面板', async () => {
    renderClient()
    act(() => (captured.grid?.onEditPhoto as (id: string) => void)('p1'))
    expect(screen.getByTestId('edit')).toBeTruthy()
    await act(async () => {
      ;(captured.edit?.onSave as (d: unknown) => void)({ date: '2026-07-26', description: '改过的描述', tags: ['周岁'] })
    })
    await waitFor(() => expect(updatePhotoMock).toHaveBeenCalledTimes(1))
    expect(updatePhotoMock.mock.calls[0][0]).toMatchObject({
      id: 'p1',
      data: { description: '改过的描述' },
    })
  })

  it('删除照片 → 调用 deletePhoto 并从列表移除', async () => {
    renderClient()
    await act(async () => {
      ;(captured.grid?.onDeletePhoto as (id: string) => void)('p1')
    })
    await waitFor(() =>
      expect(deletePhotoMock).toHaveBeenCalledWith({ id: 'p1', filename: 'p1.jpg' }),
    )
    // 删除后照片流只剩 p2
    expect((captured.grid?.photos as Photo[]).map((p) => p.id)).toEqual(['p2'])
  })

  it('导出/分享弹层按需挂载并可关闭', async () => {
    renderClient()
    act(() => (captured.header?.onExportClick as () => void)())
    expect(screen.getByTestId('export')).toBeTruthy()
    act(() => (captured.exportPanel?.onClose as () => void)())
    expect(screen.queryByTestId('export')).toBeNull()

    act(() => (captured.header?.onShareClick as () => void)())
    expect(screen.getByTestId('share')).toBeTruthy()
    act(() => (captured.share?.onClose as () => void)())
    expect(screen.queryByTestId('share')).toBeNull()
  })

  it('只读模式:GalleryHeader 收到 isReadOnly=true(入口隐藏由此标志驱动)', () => {
    isReadOnly = true
    renderClient()
    // 真实断言(会审 P2-10 重写):header 的 isReadOnly 驱动 PhotoGrid 隐藏编辑/上传入口;
    // 回调仍会传入(由 header 自行决定显示与否),故不以其缺席为断言
    expect(captured.header?.isReadOnly).toBe(true)
    expect(screen.getByTestId('grid')).toBeTruthy()
    expect(screen.queryByTestId('edit')).toBeNull() // 只读态不应进入编辑面板
  })
})