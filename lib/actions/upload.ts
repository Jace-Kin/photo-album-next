'use server'

import { prisma } from '@/lib/db'
import { writeFile } from 'fs/promises'
import { existsSync, mkdirSync } from 'fs'
import path from 'path'
import { revalidateGallery } from './revalidation'
import type { Photo } from '@/types'
import { requireAdminOrThrow } from '@/lib/auth-guard'
import {
  compressImageBuffer,
  sanitizeFilename,
  getFileExtension,
  isImageFile,
  isAllowedExtension,
  MAX_UPLOAD_SIZE,
} from '@/lib/utils/imageCompression'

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

export async function uploadPhoto(input: UploadInput): Promise<UploadActionResult> {
  try {
    const file = input.file
    await requireAdminOrThrow('uploadPhoto')
    const filename = input.filename || file?.name || ''
    const buffer = input.buffer || (file ? Buffer.from(await file.arrayBuffer()) : undefined)
    const description = input.description
    const tags = input.tags || []
    const customDate = input.customDate

    if (!buffer || buffer.length > MAX_UPLOAD_SIZE) {
      return { success: false, error: buffer?.length ? '文件过大（最大 50MB）' : '没有找到上传文件' }
    }

    const ext = getFileExtension(filename)
    if (!isAllowedExtension(filename)) {
      return { success: false, error: '不支持的文件格式' }
    }

    const sanitizedName = sanitizeFilename(filename)
    const photosDir = path.join(process.cwd(), 'public', 'photos')
    if (!existsSync(photosDir)) {
      mkdirSync(photosDir, { recursive: true })
    }

    // Use shared compression utility
    const { buffer: finalBuffer } = await compressImageBuffer(buffer, sanitizedName)
    await writeFile(path.join(photosDir, sanitizedName), finalBuffer)

    const date = customDate || new Date().toISOString().split('T')[0]
    const normalizedTags = Array.isArray(tags) && tags.length > 0 && typeof tags[0] === 'string'
      ? (tags as string[]).map((t: string) => ({ name: t }))
      : (tags as { name: string }[])

    const photo = await prisma.photo.create({
      data: {
        id: crypto.randomUUID(),
        filename: sanitizedName,
        path: '/photos/' + encodeURI(sanitizedName),
        date: new Date(date),
        description: description || null,
        tags: {
          create: normalizedTags.map((t) => ({
            tag: { connectOrCreate: { where: { name: t.name }, create: { id: crypto.randomUUID(), name: t.name } } },
          })),
        },
        type: isImageFile(ext) ? 'image' : 'video',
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
    isFavorite: row.isFavorite,
    type: row.type as 'image' | 'video' | undefined,
    tags: row.tags?.map((rt: any) => ({ id: rt.tag.id, name: rt.tag.name })) || [],
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  }
}
