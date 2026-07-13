'use server'

import { prisma } from '@/lib/db'
import { writeFile } from 'fs/promises'
import { existsSync, mkdirSync } from 'fs'
import path from 'path'
import { revalidateGallery } from './revalidation'
import type { Photo } from '@/types'

const MAX_UPLOAD_SIZE = 50 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'webm', 'mov']

function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[\/\\:*?"<>|]/g, '_')
    .replace(/\.\./g, '')
    .replace(/^\.+/, '')
    .slice(0, 255)
}

function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || ''
}

export interface UploadActionResult {
  success: boolean
  error?: string
  photo?: Photo
}

export interface UploadInput {
  file?: File
  filename?: string
  buffer?: Buffer
  description?: string
  tags?: string[] | { name: string }[]
  customDate?: string
}


/**
 * Compress image buffer using sharp
 */
async function compressImageBuffer(buffer: Buffer, filename: string): Promise<Buffer> {
  const ext = getFileExtension(filename)
  
  // Don't compress videos
  if (ALLOWED_VIDEO_EXTENSIONS.includes(ext)) {
    return buffer
  }
  
  try {
    const sharp = (await import('sharp')).default
    
    const meta = await sharp(buffer).metadata()
    const maxSide = Math.max(meta.width || 0, meta.height || 0)
    
    let pipeline = sharp(buffer)
    
    if (maxSide > 2000) {
      pipeline = pipeline.resize(2000, 2000, {
        fit: 'inside',
        withoutEnlargement: true,
      })
    }
    
    const optimized = await pipeline.jpeg({
      quality: 85,
      mozjpeg: true,
      progressive: true,
    }).toBuffer()
    
    return optimized
  } catch (error) {
    console.warn('Image compression failed:', error)
    return buffer
  }
}

const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov']


export async function uploadPhoto(input: UploadInput): Promise<UploadActionResult> {
  try {
    const file = input.file
    const filename = input.filename || file?.name || ''
    const buffer = input.buffer || (file ? Buffer.from(await file.arrayBuffer()) : undefined)
    const description = input.description
    const tags = input.tags || []
    const customDate = input.customDate

    if (!buffer || buffer.length > MAX_UPLOAD_SIZE) {
      return { success: false, error: buffer?.length ? '文件过大（最大50MB）' : '没有找到上传文件' }
    }

    const ext = getFileExtension(filename)
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return { success: false, error: '不支持的文件格式' }
    }

    const sanitizedName = sanitizeFilename(filename)
    const photosDir = path.join(process.cwd(), 'public', 'photos')
    if (!existsSync(photosDir)) {
      mkdirSync(photosDir, { recursive: true })
    }

    // Compress images before saving
    const finalBuffer = await compressImageBuffer(buffer, sanitizedName)
    await writeFile(path.join(photosDir, sanitizedName), finalBuffer)

    const date = customDate || new Date().toISOString().split('T')[0]
    const normalizedTags = Array.isArray(tags) && tags.length > 0 && typeof tags[0] === 'string'
      ? (tags as string[]).map((t) => ({ name: t }))
      : (tags as { name: string }[])

    const photo = await prisma.photo.create({
      data: {
        id: crypto.randomUUID(),
        filename: sanitizedName,
        path: `/photos/${sanitizedName}`,
        date: new Date(date),
        description: description || null,
        tags: {
          create: normalizedTags.map((t) => ({
            tag: { connectOrCreate: { where: { name: t.name }, create: { id: crypto.randomUUID(), name: t.name } } },
          })),
        },
      },
      include: { tags: { include: { tag: true } } },
    })

    await revalidateGallery()

    return {
      success: true,
      photo: toPhotoDTO(photo),
    }
  } catch (error) {
    console.error('上传文件时出错', error)
    return { success: false, error: '上传文件时发生错误' }
  }
}

function toPhotoDTO(row: any): Photo {
  return {
    id: row.id,
    filename: row.filename,
    path: row.path,
    date: new Date(row.date),
    exifDate: row.exifDate ? new Date(row.exifDate) : null,
    description: row.description,
    order: row.order,
    isCover: row.isCover,
    type: row.type as 'image' | 'video' | undefined,
    tags: row.tags?.map((rt: any) => ({ id: rt.tag.id, name: rt.tag.name })) || [],
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  }
}