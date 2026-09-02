import { prisma } from '@/lib/db'
import { computeFullMonths } from '@/lib/utils/growth'
import type { Photo } from '@/types'

export async function getPhotos(): Promise<Photo[]> {
  try {
    const rows = await prisma.photo.findMany({
      orderBy: [{ order: 'asc' }, { date: 'asc' }],
      include: { tags: { include: { tag: true } } },
    })
    
    return rows.map(row => ({
      id: row.id,
      filename: row.filename,
      path: row.path,
      date: row.date,
      exifDate: row.exifDate,
      description: row.description,
      order: row.order,
      isCover: row.isCover,
      type: row.type as 'image' | 'video' | undefined,
      tags: row.tags.map(rt => ({ id: rt.tag.id, name: rt.tag.name })),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }))
  } catch (error) {
    console.error('Failed to read photos from database:', error)
    return []
  }
}

export async function getPhotosStats(): Promise<{ count: number; growthMonths: number }> {
  try {
    const [total, first] = await Promise.all([
      prisma.photo.count(),
      prisma.photo.findFirst({ orderBy: { date: 'asc' }, select: { date: true } }),
    ])

    // 月龄以"现在"为参照,按完整月计(不满一个月不计入),与首页统计一致
    const growthMonths = first?.date ? computeFullMonths(new Date(first.date), new Date()) : 0

    return { count: total, growthMonths }
  } catch {
    return { count: 0, growthMonths: 0 }
  }
}

export async function getCollagePhotos(): Promise<{
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}[]> {
  try {
    const photos = await prisma.photo.findMany({
      where: { type: 'image' },
      orderBy: { order: 'asc' },
      take: 20,
      select: { filename: true, path: true },
    })
    
    return photos.map(p => ({
      path: p.path,
      filename: p.filename,
      lastModified: Date.now(),
      width: 800,
      height: 600,
      orientation: 'landscape' as const,
    }))
  } catch {
    return []
  }
}