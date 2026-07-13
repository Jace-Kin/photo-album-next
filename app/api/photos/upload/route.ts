import { NextRequest, NextResponse } from 'next/server'
import { writeFile, readFile, existsSync, mkdirSync } from 'fs'
import path from 'path'
import { promisify } from 'util'
import { createPhoto, deletePhoto, updatePhoto, reorderPhotos } from '@/lib/services/photos'
import { revalidateGallery } from '@/lib/actions/revalidation'

const MAX_UPLOAD_SIZE = 50 * 1024 * 1024 // 50MB
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp']
const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov']
const ALLOWED_EXTENSIONS = [...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_VIDEO_EXTENSIONS]

/**
 * Compress image using sharp and return optimized buffer + metadata
 */
async function compressImage(buffer: Buffer, filename: string): Promise<{
  optimizedBuffer: Buffer
  width: number
  height: number
  isVideo: boolean
}> {
  const ext = getFileExtension(filename)
  
  // Videos are not compressed
  if (ALLOWED_VIDEO_EXTENSIONS.includes(ext)) {
    return { optimizedBuffer: buffer, width: 0, height: 0, isVideo: true }
  }
  
  try {
    const sharp = (await import('sharp')).default
    
    // Detect orientation from EXIF
    const meta = await sharp(buffer).metadata()
    const width = meta.width || 0
    const height = meta.height || 0
    
    // If image is smaller than 2000px on longest side, just convert to JPEG
    const maxSide = Math.max(width, height)
    let resizeFilter = 'lanczos3'
    
    if (maxSide > 2000) {
      // Resize to fit within 2000px
      const resized = sharp(buffer).resize(2000, 2000, {
        fit: 'inside',
        withoutEnlargement: true,
        kernel: resizeFilter,
      })
      buffer = await resized.toBuffer()
    }
    
    // Convert to optimized JPEG/WebP
    const optimized = sharp(buffer).jpeg({
      quality: 85,
      mozjpeg: true,
      progressive: true,
    })
    
    const optimizedBuffer = await optimized.toBuffer()
    
    return { optimizedBuffer, width: 2000, height: Math.round(2000 * (height / width)), isVideo: false }
  } catch (error) {
    console.warn('Image compression failed, using original:', error)
    return { optimizedBuffer: buffer, width: 0, height: 0, isVideo: false }
  }
}



const PHOTOS_DIR = path.join(process.cwd(), 'public', 'photos')
const PHOTOS_JSON_PATH = path.join(process.cwd(), 'public', 'data', 'photos.json')

function sanitizeFilename(filename: string): string {
  // Remove path traversal sequences, keep only safe characters
  return filename
    .replace(/[\/\\:*?"<>|]/g, '_')
    .replace(/\.\./g, '')
    .replace(/^\.+/, '')
    .slice(0, 255)
}

function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()!.toLowerCase() : ''
}

function isImageFile(extension: string): boolean {
  return ALLOWED_IMAGE_EXTENSIONS.includes(extension)
}

async function getImageMetadata(filePath: string): Promise<{ date?: string; width?: number; height?: number }> {
  try {
    const sharp = (await import('sharp')).default
    const metadata = await sharp(filePath).metadata()
    let date: string | undefined
    if (metadata.exif) {
      const exifString = metadata.exif.toString('utf8')
      const match = exifString.match(/DateTimeOriginal[^\x00]*?(\d{4}:\d{2}:\d{2})/)
      if (match?.[1]) {
        const [year, month, day] = match[1].split(':')
        date = `${year}-${month}-${day}`
      }
    }
    return { date, width: metadata.width, height: metadata.height }
  } catch {
    return {}
  }
}

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const description = formData.get('description') as string | null
    const tags = formData.get('tags') as string | null
    const customDate = formData.get('date') as string | null

    if (!file) {
      return NextResponse.json({ error: '娌℃湁鎵惧埌上传文件' }, { status: 400 })
    }

    // Security: Size limit
    if (file.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: `文件大小超过限制（最大${MAX_UPLOAD_SIZE / 1024 / 1024}MB）` }, { status: 413 })
    }

    // Security: Extension whitelist
    const ext = getFileExtension(file.name)
    if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ error: '不支持的文件格式。支持的格式: ' + ALLOWED_EXTENSIONS.join(', ') }, { status: 400 })
    }

    // Security: Sanitize filename
    const sanitizedName = sanitizeFilename(file.name)
    if (!sanitizedName || sanitizedName === file.name) {
      // If sanitization changed nothing and name is suspicious, reject
      if (/[\/\\]/.test(file.name)) {
        return NextResponse.json({ error: '非法的文件名' }, { status: 400 })
      }
    }

    if (!existsSync(PHOTOS_DIR)) {
      mkdirSync(PHOTOS_DIR, { recursive: true })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const filePath = path.join(PHOTOS_DIR, sanitizedName)
    await promisify(writeFile)(filePath, buffer)

    const fileType = isImageFile(ext) ? 'image' : 'video'
    let exifDate: string | undefined
    let width: number | undefined
    let height: number | undefined

    if (fileType === 'image') {
      const metadata = await getImageMetadata(filePath)
      exifDate = metadata.date
      width = metadata.width
      height = metadata.height
    }

    const photoDate = customDate || exifDate || new Date().toISOString().split('T')[0]
    const tagList = tags ? tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => ({ name: t })) : []

    const photo = await createPhoto({
      filename: sanitizedName,
      path: '/photos/' + sanitizedName,
      date: photoDate,
      description: description || null,
      tags: tagList,
      type: fileType,
    })

    await revalidateGallery()

    return NextResponse.json({ success: true, photo })
  } catch (error) {
    console.error('上传文件时出错', error)
    return NextResponse.json({ error: '上传文件时发生错误' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { photos } = body

    if (!Array.isArray(photos)) {
      return NextResponse.json({ error: 'Invalid data: photos must be an array' }, { status: 400 })
    }

    // Bulk update via revalidation
    await revalidateGallery()
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to save photos' }, { status: 500 })
  }
}