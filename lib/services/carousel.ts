import { prisma } from '@/lib/db'
import { getShimmer } from '@/lib/constants/bannerMedia'

// 轮播媒体项:含 carouselId/photoId 用于编辑,继承 MediaItem 显示字段
export interface CarouselItem {
  carouselId: string
  photoId: string
  type: 'image' | 'video'
  src: string
  poster?: string
  blurDataURL?: string
}

// 查询轮播照片列表(按 order 升序),供首页和浏览页 SSR 调用
export async function getCarouselItems(): Promise<CarouselItem[]> {
  const rows = await prisma.carouselPhoto.findMany({
    orderBy: { order: 'asc' },
    include: { photo: true },
  })
  return rows.map((row) => ({
    carouselId: row.id,
    photoId: row.photoId,
    type: (row.photo.type as 'image' | 'video') || 'image',
    src: row.photo.path,
    poster: row.photo.thumbnailPath || undefined,
    blurDataURL: getShimmer(),
  }))
}

// 查询轮播照片的 photoId 有序列表(供编辑面板初始化用)
export async function getCarouselPhotoIds(): Promise<string[]> {
  const rows = await prisma.carouselPhoto.findMany({
    orderBy: { order: 'asc' },
    select: { photoId: true },
  })
  return rows.map((r) => r.photoId)
}
