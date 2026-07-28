// livePhotoVideoPath 透传：getAllPhotos→toPhotoDTO 已映射；此处仅照片列表。
import { NextResponse } from 'next/server'
import { getAllPhotos } from '@/lib/services/photos'

export async function GET() {
  const photos = await getAllPhotos()
  return NextResponse.json(photos)
}
