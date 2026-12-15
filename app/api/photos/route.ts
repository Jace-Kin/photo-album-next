// livePhotoVideoPath 透传：getAllPhotos→toPhotoDTO 已映射；此处仅照片列表。
import { NextResponse } from 'next/server'
import { getAllPhotos } from '@/lib/services/photos'
import { startSlow } from '@/lib/utils/slow-log'
import { isDemoMode, getDemoPhotos } from '@/lib/demo'

export async function GET() {
  // demo 模式返回同一份示例数据，客户端刷新不会把画廊打回空列表。
  if (isDemoMode()) {
    return NextResponse.json(getDemoPhotos())
  }
  const slow = startSlow('GET /api/photos')
  const photos = await getAllPhotos()
  slow.done(photos.length)
  return NextResponse.json(photos)
}
