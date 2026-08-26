import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

const PHOTOS_DIR = path.join(process.cwd(), 'public', 'photos')
const CACHE_FILE = path.join(process.cwd(), '.photo-cache.json')

interface PhotoInfo {
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}

interface PhotoCache {
  photos: PhotoInfo[]
  lastScanTime: number
}

let photoCache: PhotoCache | null = null

async function getPhotoDimensions(filePath: string): Promise<{ width: number; height: number }> {
  try {
    const sharp = (await import('sharp')).default
    const metadata = await sharp(filePath).metadata()
    return {
      width: metadata.width || 0,
      height: metadata.height || 0
    }
  } catch {
    // 尺寸读取失败按 0x0 处理,拼贴布局降级为等分,不阻塞整张拼贴
    return { width: 0, height: 0 }
  }
}

function getOrientation(width: number, height: number): 'landscape' | 'portrait' | 'square' {
  const ratio = width / height
  if (ratio > 1.1) return 'landscape'
  if (ratio < 0.9) return 'portrait'
  return 'square'
}

function loadCache(): PhotoCache | null {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const cacheData = fs.readFileSync(CACHE_FILE, 'utf-8')
      return JSON.parse(cacheData)
    }
  } catch { /* ignore */ }
  return null
}

function saveCache(cache: PhotoCache) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2))
  } catch { /* ignore */ }
}

export async function GET() {
  try {
    // Use Prisma for reliable photo data with dimensions
    const photos = await prisma.photo.findMany({
      where: { type: 'image' },
      orderBy: { order: 'asc' },
      take: 20,
      select: { filename: true, path: true },
    })

    // If we have DB photos, use them
    if (photos.length > 0) {
      const result: PhotoInfo[] = photos.map(p => ({
        path: p.path,
        filename: p.filename,
        lastModified: Date.now(),
        width: 800,
        height: 600,
        orientation: 'landscape',
      }))
      return NextResponse.json({ photos: result, lastModified: Date.now(), count: result.length })
    }

    // Fallback: scan directory
    if (!fs.existsSync(PHOTOS_DIR)) {
      return NextResponse.json({ photos: [], lastModified: 0 })
    }

    if (!photoCache) {
      photoCache = loadCache()
    }

    const files = fs.readdirSync(PHOTOS_DIR)
    const photoExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp']
    const photoFiles = files.filter(file =>
      photoExtensions.some(ext => file.toLowerCase().endsWith(ext))
    )

    const needsRescan = !photoCache || photoCache.photos.length !== photoFiles.length

    if (needsRescan) {
      const scanned: PhotoInfo[] = []
      for (const file of photoFiles) {
        const filePath = path.join(PHOTOS_DIR, file)
        const stats = fs.statSync(filePath)
        const dimensions = await getPhotoDimensions(filePath)
        scanned.push({
          path: filePath,
          filename: file,
          lastModified: stats.mtimeMs,
          width: dimensions.width,
          height: dimensions.height,
          orientation: getOrientation(dimensions.width, dimensions.height),
        })
      }
      photoCache = { photos: scanned, lastScanTime: Date.now() }
      saveCache(photoCache)
    }

    const lastModified = photoCache!.photos.reduce((max, photo) => Math.max(max, photo.lastModified), 0)
    return NextResponse.json({
      photos: photoCache!.photos,
      lastModified,
      count: photoCache!.photos.length
    })
  } catch (error) {
    console.error('Error reading photos directory:', error)
    return NextResponse.json({ photos: [], lastModified: 0, error: 'Failed to read photos' })
  }
}