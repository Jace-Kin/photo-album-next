import { NextResponse } from 'next/server'
import { getPhotosStats } from '@/lib/services/photos'

export async function GET() {
  const stats = await getPhotosStats()
  return NextResponse.json({ count: stats.count, growthMonths: stats.growthMonths })
}