import { NextResponse } from 'next/server'
import { getPhotosStats } from '@/lib/services/photos'
import { startSlow } from '@/lib/utils/slow-log'
import { isDemoMode, getDemoStats } from '@/lib/demo'

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json(getDemoStats())
  }
  const slow = startSlow('GET /api/photos/stats')
  const stats = await getPhotosStats()
  slow.done(stats.count)
  return NextResponse.json({ count: stats.count, growthMonths: stats.growthMonths })
}