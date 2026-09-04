import type { Photo } from '@/types'

// 画廊照片筛选/排序纯逻辑(从 GalleryClient 抽出以便单测):
// 行为契约——
// - 搜索:文件名/描述/标签名 任一包含关键词(不区分大小写)
// - 标签:photo.tags 中任一 name 命中 filter.tags 即保留
// - 收藏:filter.favoritesOnly 为 true 时仅保留 isFavorite 为真的照片
// - 日期:end 含当日(end 设为 23:59:59.999)
// - 主排序:拍摄日期(exifDate 优先于 date)降序;同日期按 order 升序;
//   asc = 在综合结果上整体倒转(日期方向与组内顺序一并反转)

export interface GalleryFilter {
  tags: string[]
  dateStart: string | null
  dateEnd: string | null
  /** 仅看收藏的照片 */
  favoritesOnly?: boolean
}

export function filterAndSortPhotos(
  photos: Photo[],
  opts: {
    searchQuery: string
    filter: GalleryFilter
    sortType: 'asc' | 'desc'
  },
): Photo[] {
  let result = photos

  if (opts.searchQuery) {
    const query = opts.searchQuery.toLowerCase()
    result = result.filter(
      (photo) =>
        photo.filename.toLowerCase().includes(query) ||
        photo.description?.toLowerCase().includes(query) ||
        photo.tags?.some((tag: { name: string }) => tag.name.toLowerCase().includes(query)),
    )
  }

  if (opts.filter.tags.length > 0) {
    result = result.filter((p) => p.tags?.some((t) => opts.filter.tags.includes(t.name)))
  }

  if (opts.filter.favoritesOnly) {
    result = result.filter((p) => !!p.isFavorite)
  }

  if (opts.filter.dateStart) {
    const start = new Date(opts.filter.dateStart)
    result = result.filter((p) => new Date(p.exifDate || p.date) >= start)
  }
  if (opts.filter.dateEnd) {
    const end = new Date(opts.filter.dateEnd)
    end.setHours(23, 59, 59, 999)
    result = result.filter((p) => new Date(p.exifDate || p.date) <= end)
  }

  const sorted = [...result].sort((a, b) => {
    const dateA = new Date(a.exifDate || a.date).getTime()
    const dateB = new Date(b.exifDate || b.date).getTime()
    if (dateB !== dateA) return dateB - dateA
    return a.order - b.order
  })
  return opts.sortType === 'asc' ? sorted.reverse() : sorted
}
