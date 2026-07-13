import { NextResponse } from 'next/server'
import { getAllPhotos } from '@/lib/services/photos'

export async function GET() {
  const photos = await getAllPhotos()
  return NextResponse.json(photos)
}