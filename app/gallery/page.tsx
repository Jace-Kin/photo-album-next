import { getAllPhotos } from '@/lib/services/photos'
import { syncPhotosFromDisk } from '@/lib/services/sync'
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

  return <GalleryClient initialPhotos={photos} />
}
