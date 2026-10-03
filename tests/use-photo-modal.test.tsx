// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePhotoModal } from '@/lib/hooks/usePhotoModal'
import type { Photo } from '@/types'

// 灯箱导航 hook 测试(jsdom):
// 锁住索引取模循环——自动播放"视频播完前进"与键盘翻页都依赖它,
// 历史上出现过方向键一次跳 2 张的 bug,边界必须锁死。

const photo = (id: string): Photo =>
  ({
    id, filename: `${id}.jpg`, path: `/photos/${id}.jpg`,
    date: new Date('2026-01-01'), order: 0, isCover: false, isFavorite: false,
    tags: [], createdAt: new Date(), updatedAt: new Date(),
  }) as Photo

const PHOTOS = [photo('a'), photo('b'), photo('c')]

// getPhotoCardRect 按 photo.id 从 photoCardRefs 取卡片矩形,
// 未注册卡片时 openModal 拿不到动画原点(返回 null)——测试需先挂桩。
function mountCards(refs: { current: Map<string, HTMLDivElement> }) {
  for (const p of PHOTOS) {
    const el = document.createElement('div')
    el.dataset.pid = p.id
    refs.current.set(p.id, el)
  }
}

describe('usePhotoModal 灯箱导航', () => {
  beforeEach(() => {
    // jsdom 里 getBoundingClientRect 全返回 0,给卡片桩真实矩形
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 10, left: 20, bottom: 210, right: 220, width: 200, height: 200, x: 20, y: 10,
      toJSON: () => ({}),
    } as DOMRect)
  })

  it('openModal 打开并定位到指定索引(带动画原点)', () => {
    const { result } = renderHook(() => usePhotoModal())
    mountCards(result.current.photoCardRefs)
    act(() => result.current.openModal(1, PHOTOS))
    expect(result.current.isModalOpen).toBe(true)
    expect(result.current.currentPhotoIndex).toBe(1)
    expect(result.current.animationOrigin).toEqual({ x: 20, y: 10, width: 200, height: 200 })
  })

  it('openModal 索引越界时仍打开但无动画原点(不崩)', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.openModal(99, PHOTOS))
    expect(result.current.isModalOpen).toBe(true)
    expect(result.current.animationOrigin).toBeNull()
  })

  it('nextPhoto 在末尾循环回 0(自动播放依赖此边界)', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.openModal(2, PHOTOS))
    act(() => result.current.nextPhoto(3))
    expect(result.current.currentPhotoIndex).toBe(0)
  })

  it('prevPhoto 在开头循环到末尾', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.openModal(0, PHOTOS))
    act(() => result.current.prevPhoto(3))
    expect(result.current.currentPhotoIndex).toBe(2)
  })

  it('total=0 护栏:next/prev 不产生 NaN 索引(筛选到零结果场景,会审 P2-4)', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.nextPhoto(0))
    act(() => result.current.prevPhoto(0))
    expect(Number.isNaN(result.current.currentPhotoIndex)).toBe(false)
  })

  it('连续 next 逐张前进(一次调用只 +1)', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.openModal(0, PHOTOS))
    act(() => result.current.nextPhoto(3))
    expect(result.current.currentPhotoIndex).toBe(1)
    act(() => result.current.nextPhoto(3))
    expect(result.current.currentPhotoIndex).toBe(2)
  })

  it('closeModal 关闭并清动画原点', () => {
    const { result } = renderHook(() => usePhotoModal())
    act(() => result.current.openModal(0, PHOTOS))
    act(() => result.current.closeModal())
    expect(result.current.isModalOpen).toBe(false)
    expect(result.current.animationOrigin).toBeNull()
  })

  it('getFirstVisiblePhotoIndex:空列表返回 0;同高取最靠左者', () => {
    const { result } = renderHook(() => usePhotoModal())
    expect(result.current.getFirstVisiblePhotoIndex([])).toBe(0)

    const rects: Record<string, DOMRect> = {
      a: { top: 100, left: 0, bottom: 300, right: 200 } as DOMRect,
      b: { top: 20, left: 50, bottom: 220, right: 250 } as DOMRect,
      c: { top: 20, left: 10, bottom: 220, right: 210 } as DOMRect,
    }
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const pid = (this as HTMLElement).dataset?.pid ?? ''
      return rects[pid] ?? ({ top: 0, bottom: 0, left: 0, right: 0 } as DOMRect)
    })
    mountCards(result.current.photoCardRefs)
    expect(result.current.getFirstVisiblePhotoIndex(PHOTOS)).toBe(2) // c 与 b 同为 top 20,c 更靠左
  })
})