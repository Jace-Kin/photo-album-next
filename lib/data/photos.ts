import { getPhotosStats as getStatsFromPrisma } from '@/lib/services/photos'

interface CollagePhoto {
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}

export async function getPhotosStats() {
  const stats = await getStatsFromPrisma()
  return { count: stats.count, growthMonths: stats.growthMonths }
}

export async function getCollagePhotos(): Promise<CollagePhoto[]> {
  // Return empty array - collage logic moved to collage API
  return []
}