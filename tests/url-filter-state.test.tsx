// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useUrlFilterState } from '@/lib/hooks/useUrlFilterState'

// URL 筛选联动测试(jsdom):
// 画廊把排序/搜索/标签/日期都编码进 URL(可分享、可前进后退),
// 之前这条链路只靠手测——这里锁住"初始解析"与"改状态→push 新 URL"两侧。

const pushMock = vi.fn()
let currentParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => currentParams,
  usePathname: () => '/gallery',
}))

describe('useUrlFilterState URL 联动', () => {
  beforeEach(() => {
    pushMock.mockReset()
    currentParams = new URLSearchParams()
  })

  it('初始从 URL 解析排序/标签/日期', () => {
    currentParams = new URLSearchParams('sort=asc&tags=周岁,满月&start=2026-01-01&end=2026-08-01')
    const { result } = renderHook(() => useUrlFilterState())
    expect(result.current.sortType).toBe('asc')
    expect(result.current.filter.tags).toEqual(['周岁', '满月'])
    expect(result.current.filter.dateStart).toBe('2026-01-01')
    expect(result.current.filter.dateEnd).toBe('2026-08-01')
  })

  it('无参数时默认降序、无标签', () => {
    const { result } = renderHook(() => useUrlFilterState())
    expect(result.current.sortType).toBe('desc')
    expect(result.current.filter.tags).toEqual([])
  })

  it('setSortType → push 带 sort 参数且保留 pathname', () => {
    const { result } = renderHook(() => useUrlFilterState())
    act(() => result.current.setSortType('asc'))
    expect(pushMock).toHaveBeenCalledWith('/gallery?sort=asc', { scroll: false })
  })

  it('setFilter 标签 → 逗号拼接进 URL;空标签则移除该参数', () => {
    const { result } = renderHook(() => useUrlFilterState())
    act(() => result.current.setFilter({ tags: ['周岁', '满月'] }))
    expect(pushMock).toHaveBeenLastCalledWith('/gallery?tags=%E5%91%A8%E5%B2%81%2C%E6%BB%A1%E6%9C%88', { scroll: false })
    act(() => result.current.setFilter({ tags: [] }))
    expect(pushMock).toHaveBeenLastCalledWith('/gallery', { scroll: false })
  })

  it('日期范围写入 start/end', () => {
    const { result } = renderHook(() => useUrlFilterState())
    act(() => result.current.setFilter({ dateStart: '2026-01-01' }))
    expect(pushMock).toHaveBeenLastCalledWith('/gallery?start=2026-01-01', { scroll: false })
  })

  it('searchQuery 取自 URL 并经 300ms 防抖(URL 变化后延迟呈现)', async () => {
    const { result, rerender } = renderHook(() => useUrlFilterState())
    expect(result.current.searchQuery).toBe('')
    // 搜索词来源是 URL(setSearchQuery 只负责 push,值由路由回填),故先改 URL 再重渲染
    currentParams = new URLSearchParams('search=%E5%91%A8%E5%B2%81')
    rerender()
    expect(result.current.searchQuery).toBe('') // 防抖窗口内仍为空
    await waitFor(() => expect(result.current.searchQuery).toBe('周岁'), { timeout: 2000 })
  })

  it('clearAll → push 回纯 pathname', () => {
    currentParams = new URLSearchParams('sort=asc&tags=x')
    const { result } = renderHook(() => useUrlFilterState())
    act(() => result.current.clearAll())
    expect(pushMock).toHaveBeenCalledWith('/gallery', { scroll: false })
  })
})