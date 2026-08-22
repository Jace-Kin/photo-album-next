import { getAllPhotos } from '@/lib/services/photos'
import { getCarouselItems, type CarouselItem } from '@/lib/services/carousel'
import { syncPhotosFromDisk } from '@/lib/services/sync'
import { Suspense } from 'react'
import type { Photo } from '@/types'
import GalleryClient from '@/components/gallery/GalleryClient'

export default async function GalleryPage() {
  // 渲染前增量同步磁盘新增照片(幂等、限流、自带并发锁)。
  // 同步失败绝不影响画廊回退到空相册,因此独立 try。
  try {
    await syncPhotosFromDisk()
  } catch (e) {
    console.warn('Photo sync skipped:', e)
  }

  let photos: Photo[] = []
  try {
    photos = await getAllPhotos()
  } catch (error) {
    console.warn('Failed to load photos from database, using empty gallery')
  }

  let carouselItems: CarouselItem[] = []
  try {
    carouselItems = await getCarouselItems()
  } catch (error) {
    console.warn('Failed to load carousel items from database')
  }

  return (
    <Suspense>
      <GalleryClient initialPhotos={photos} initialCarouselItems={carouselItems} />
    </Suspense>
  )
}
