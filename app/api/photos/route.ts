// livePhotoVideoPath 透传：getAllPhotos→toPhotoDTO 已映射；此处仅照片列表。
import { NextResponse } from 'next/server'
import { getAllPhotos } from '@/lib/services/photos'
import { startSlow } from '@/lib/utils/slow-log'

export async function GET() {
  const slow = startSlow('GET /api/photos')
  const photos = await getAllPhotos()
  slow.done(photos.length)
  return NextResponse.json(photos)
}
