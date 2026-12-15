import demoRaw from '@/public/data/photos.demo.json'
import type { Photo } from '@/types'
import type { CarouselItem } from '@/lib/services/carousel'
import { computeFullMonths } from '@/lib/utils/growth'

// demo 模式的唯一数据源：public/data/photos.demo.json（已脱敏的示例数据）。
// 真实相册的数据来自 SQLite + public/photos；本模块不读写数据库、不扫描照片目录，
// 因此无论 demo 模式怎么开关，都不会污染真实项目数据。

interface DemoRawPhoto {
  id?: string
  filename: string
  path: string
  date: string
  exifDate?: string | null
  description?: string | null
  order?: number
  isCover?: boolean
  type?: string
  width?: number
  height?: number
  tags?: Array<{ id?: string; name: string }>
}

const raw = (demoRaw as unknown as DemoRawPhoto[]) ?? []

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === '1' || process.env.NEXT_PUBLIC_DEMO_MODE === '1'
}

function toPhoto(p: DemoRawPhoto, index: number): Photo {
  const date = new Date(p.date)
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  return {
    id: p.id || `demo-${String(index + 1).padStart(3, '0')}`,
    filename: p.filename,
    path: p.path,
    date: safeDate,
    exifDate: p.exifDate ? new Date(p.exifDate) : null,
    description: p.description ?? null,
    order: p.order ?? index + 1,
    isCover: p.isCover ?? index === 0,
    isFavorite: false,
    tags: (p.tags || []).map((t, ti) => ({
      id: t.id || `demo-tag-${index}-${ti}`,
      name: t.name,
    })),
    createdAt: safeDate,
    updatedAt: safeDate,
    type: (p.type as 'image' | 'video') || 'image',
    width: p.width ?? null,
    height: p.height ?? null,
  }
}

let cachedPhotos: Photo[] | null = null

export function getDemoPhotos(): Photo[] {
  if (!cachedPhotos) cachedPhotos = raw.map(toPhoto)
  return cachedPhotos
}

export function getDemoStats(): { count: number; growthMonths: number } {
  const photos = getDemoPhotos()
  const earliest = photos.reduce<Date | null>((min, p) => {
    if (Number.isNaN(p.date.getTime())) return min
    return !min || p.date < min ? p.date : min
  }, null)
  // 示例数据固定跨 0-3 岁，避免首页出现 0 个月的空统计。
  const growthMonths = earliest ? Math.max(1, computeFullMonths(earliest, new Date())) : 0
  return { count: photos.length, growthMonths }
}

export function getDemoCollagePhotos(): Array<{
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}> {
  return getDemoPhotos()
    .filter((p) => (p.type || 'image') === 'image')
    .slice(0, 20)
    .map((p) => {
      const width = p.width || 960
      const height = p.height || 640
      const ratio = width / height
      return {
        path: p.path,
        filename: p.filename,
        lastModified: 0,
        width,
        height,
        orientation: ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square',
      }
    })
}

export function getDemoCarouselItems(): CarouselItem[] {
  return getDemoPhotos()
    .filter((p) => (p.type || 'image') === 'image')
    .slice(0, 6)
    .map((p, i) => ({
      carouselId: `demo-carousel-${i + 1}`,
      photoId: p.id,
      type: 'image' as const,
      src: p.path,
      poster: undefined,
      blurDataURL: undefined,
    }))
}
