import { getAllPhotos } from '@/lib/services/photos'
import { getCarouselItems, type CarouselItem } from '@/lib/services/carousel'
import { syncPhotosFromDisk } from '@/lib/services/sync'
import { Suspense } from 'react'
import type { Photo } from '@/types'
import GalleryClient from '@/components/gallery/GalleryClient'

// force-dynamic:与 /home 同理——照片/轮播可被后台编辑与磁盘同步随时改变,
// 静态预渲染会在构建时把 Suspense 边界烙成空壳(x-nextjs-prerender),
// 生产端水合恢复不了该边界,导致画廊整页空白且客户端导航永久挂起。
// 每次请求现渲染(配合 next.config 的 60s SWR 页面缓存,性能无虞)。
export const dynamic = 'force-dynamic'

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
