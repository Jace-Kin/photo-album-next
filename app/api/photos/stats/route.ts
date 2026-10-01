import { NextResponse } from 'next/server'
import { getPhotosStats } from '@/lib/services/photos'
import { startSlow } from '@/lib/utils/slow-log'

export async function GET() {
  const slow = startSlow('GET /api/photos/stats')
  const stats = await getPhotosStats()
  slow.done(stats.count)
  return NextResponse.json({ count: stats.count, growthMonths: stats.growthMonths })
}