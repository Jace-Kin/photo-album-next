'use server'

import { prisma, checkpointDb } from '@/lib/db'
import { revalidateGallery } from './revalidation'
import { requireAdminOrThrow } from '@/lib/auth-guard'
import { getShimmer } from '@/lib/constants/bannerMedia'
import type { CarouselItem } from '@/lib/services/carousel'

// 批量替换轮播照片列表:传入有序 photoId 数组,整体替换
// 返回更新后的 CarouselItem[] 供客户端直接更新本地状态
export async function setCarouselPhotoIds(
  photoIds: string[]
): Promise<{ success: boolean; data?: CarouselItem[]; error?: string }> {
  try {
    await requireAdminOrThrow('setCarouselPhotoIds')

    await prisma.$transaction([
      prisma.carouselPhoto.deleteMany({}),
      ...photoIds.map((photoId, order) =>
        prisma.carouselPhoto.create({ data: { photoId, order } })
      ),
    ])

    const rows = await prisma.carouselPhoto.findMany({
      orderBy: { order: 'asc' },
      include: { photo: true },
    })
    const data: CarouselItem[] = rows.map((row) => ({
      carouselId: row.id,
      photoId: row.photoId,
      type: (row.photo.type as 'image' | 'video') || 'image',
      src: row.photo.path,
      poster: row.photo.thumbnailPath || undefined,
      blurDataURL: getShimmer(),
    }))

    await revalidateGallery()
    await checkpointDb()

    return { success: true, data }
  } catch (error) {
    console.error('Error setting carousel photos:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update carousel',
    }
  }
}
