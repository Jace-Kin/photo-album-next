import { describe, it, expect } from 'vitest'
import { filterAndSortPhotos } from '@/lib/gallery/filter-sort'
import type { Photo } from '@/types'

// 画廊筛选/排序契约测试(逻辑从 GalleryClient 抽出时锁定行为)

function photo(p: Partial<Photo> & { id: string }): Photo {
  return {
    filename: p.id + '.jpg',
    path: '/' + p.id,
    date: new Date('2026-01-01'),
    order: 0,
    isCover: false,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...p,
  } as Photo
}

const A = photo({ id: 'a', order: 1, tags: [{ id: 't1', name: '周岁' }] })
const B = photo({ id: 'b', order: 2 })
const C = photo({ id: 'c', order: 3, description: '抓周礼' })
const F = photo({ id: 'f', order: 4, isFavorite: true })

describe('gallery 筛选/排序契约', () => {
  it('无筛选条件时:同日期按 order 升序(自定义顺序)', () => {
    const r = filterAndSortPhotos([B, A, C], { searchQuery: '', filter: { tags: [], dateStart: null, dateEnd: null }, sortType: 'desc' })
    expect(r.map((p) => p.id)).toEqual(['a', 'b', 'c'])
  })

  it('asc 在综合结果上整体倒转(日期方向与组内顺序一并反转)', () => {
    const r = filterAndSortPhotos([B, A, C], { searchQuery: '', filter: { tags: [], dateStart: null, dateEnd: null }, sortType: 'asc' })
    expect(r.map((p) => p.id)).toEqual(['c', 'b', 'a'])
  })

  it('搜索命中文件名/描述/标签名任一(不区分大小写)', () => {
    const q = (s: string) => filterAndSortPhotos([A, B, C], { searchQuery: s, filter: { tags: [], dateStart: null, dateEnd: null }, sortType: 'desc' })
    expect(q('C.JPG').map((p) => p.id)).toEqual(['c'])
    expect(q('抓周').map((p) => p.id)).toEqual(['c'])
    expect(q('周岁').map((p) => p.id)).toEqual(['a']) // a 的标签名命中;c 的"抓周礼"不含"周岁"
  })

  it('标签筛选:任一 tag 命中即保留', () => {
    const r = filterAndSortPhotos([A, B], { searchQuery: '', filter: { tags: ['周岁'], dateStart: null, dateEnd: null }, sortType: 'desc' })
    expect(r.map((p) => p.id)).toEqual(['a'])
  })

  it('收藏筛选:favoritesOnly 仅保留 isFavorite;false/未传不过滤', () => {
    const all = [A, B, F]
    expect(filterAndSortPhotos(all, { searchQuery: '', filter: { tags: [], dateStart: null, dateEnd: null, favoritesOnly: true }, sortType: 'desc' }).map((p) => p.id)).toEqual(['f'])
    expect(filterAndSortPhotos(all, { searchQuery: '', filter: { tags: [], dateStart: null, dateEnd: null, favoritesOnly: false }, sortType: 'desc' }).map((p) => p.id)).toEqual(['a', 'b', 'f'])
    expect(filterAndSortPhotos(all, { searchQuery: '', filter: { tags: [], dateStart: null, dateEnd: null }, sortType: 'desc' }).map((p) => p.id)).toEqual(['a', 'b', 'f'])
  })

  it('收藏筛选与标签筛选叠加:交集语义', () => {
    const favTagged = photo({ id: 'g', order: 5, isFavorite: true, tags: [{ id: 't2', name: '周岁' }] })
    const r = filterAndSortPhotos([A, F, favTagged], {
      searchQuery: '',
      filter: { tags: ['周岁'], dateStart: null, dateEnd: null, favoritesOnly: true },
      sortType: 'desc',
    })
    expect(r.map((p) => p.id)).toEqual(['g'])
  })

  it('日期范围:end 含当日;exifDate 优先于 date', () => {
    const withExif = photo({ id: 'x', exifDate: new Date('2025-06-15T10:00:00') })
    const r = filterAndSortPhotos([A, B, C, withExif], {
      searchQuery: '',
      filter: { tags: [], dateStart: '2025-06-15', dateEnd: '2025-06-15' },
      sortType: 'desc',
    })
    // end 含 23:59:59.999 => 当日全天命中;x 的 exifDate 在范围内,date 不影响
    expect(r.map((p) => p.id)).toEqual(['x'])
  })

  it('筛选与排序组合不修改原数组(纯函数)', () => {
    const input = [B, A]
    filterAndSortPhotos(input, { searchQuery: 'a', filter: { tags: ['x'], dateStart: null, dateEnd: null }, sortType: 'asc' })
    expect(input.map((p) => p.id)).toEqual(['b', 'a'])
  })
})
