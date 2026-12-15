import { getAllPhotos } from '@/lib/services/photos'
import { getCarouselItems, type CarouselItem } from '@/lib/services/carousel'
import { syncPhotosFromDisk } from '@/lib/services/sync'
import { revalidatePath } from 'next/cache'
import { startSlow } from '@/lib/utils/slow-log'
import { Suspense } from 'react'
import type { Photo } from '@/types'
import GalleryClient from '@/components/gallery/GalleryClient'
import DemoBanner from '@/components/demo/DemoBanner'
import {
  isDemoMode,
  getDemoPhotos,
  getDemoCarouselItems,
} from '@/lib/demo'

// force-dynamic:与 /home 同理——照片/轮播可被后台编辑与磁盘同步随时改变,
// 静态预渲染会在构建时把 Suspense 边界烙成空壳(x-nextjs-prerender),
// 生产端水合恢复不了该边界,导致画廊整页空白且客户端导航永久挂起。
// 每次请求现渲染(配合 next.config 的 60s SWR 页面缓存,性能无虞)。
export const dynamic = 'force-dynamic'

export default async function GalleryPage() {
  // demo 模式：不触发磁盘同步、不查数据库，示例照片与真实相册完全隔离。
  if (isDemoMode()) {
    return (
      <>
        <Suspense>
          <GalleryClient
            initialPhotos={getDemoPhotos()}
            initialCarouselItems={getDemoCarouselItems()}
            demoMode
          />
        </Suspense>
        <DemoBanner />
      </>
    )
  }

  const slow = startSlow('GET /gallery')
  // 磁盘同步移出渲染关键路径(2026-09-30):慢盘实测全量扫盘 ~7.8s,原实现
  // 让每个访问者都在首字节前干等;改为后台触发 + 完成后 revalidate,
  // 本次渲染先用库内既有数据(最多旧一个同步周期),新照片随后自动出现。
  void syncPhotosFromDisk()
    .then((r) => {
      if (r.added || r.removed || r.restored) revalidatePath('/gallery')
    })
    .catch((e) => console.warn('Photo sync skipped:', e))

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
  slow.done(photos.length)

  return (
    <Suspense>
      <GalleryClient initialPhotos={photos} initialCarouselItems={carouselItems} />
    </Suspense>
  )
}
