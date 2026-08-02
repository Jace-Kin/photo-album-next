'use server'

import { prisma, checkpointDb } from '@/lib/db'
import { unlink } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'
import { revalidateGallery } from './revalidation'
import type { Photo } from '@/types'
import { requireAdminOrThrow } from '@/lib/auth-guard'
import { tagReplaceCreate } from '@/lib/services/photos'

export interface ActionResult<T = void> {
  success: boolean
  data?: T
  error?: string
}

export interface PhotoActionResult extends ActionResult<Photo> {
  photo?: Photo
}

export interface UpdatePhotoInput {
  id: string
  data: {
    description?: string | null
    tags?: { name: string }[]
    date?: string
  }
}

export interface DeletePhotoInput {
  id: string
  filename?: string
}

export interface ReorderPhotosInput {
  photos: Array<{ id: string; order: number }>
}

export async function updatePhoto(input: UpdatePhotoInput): Promise<PhotoActionResult> {
  try {
    const { id, data } = input
    await requireAdminOrThrow('updatePhoto')
    const row = await prisma.photo.update({
      where: { id },
      data: {
        ...(data.description !== undefined && { description: data.description }),
        ...(data.date && { date: new Date(data.date) }),
        // 空数组即清空标签;tagReplaceCreate 无条件 deleteMany + connectOrCreate。
        ...(data.tags !== undefined && {
          tags: tagReplaceCreate(data.tags),
        }),
      },
      include: { tags: { include: { tag: true } } },
    })

    await revalidateGallery()
    await checkpointDb()

    return {
      success: true,
      photo: toPhotoDTO(row),
    }
  } catch (error) {
    console.error('Error updating photo:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Failed to update photo' }
  }
}

export async function deletePhoto(input: DeletePhotoInput): Promise<ActionResult> {
  try {
    await requireAdminOrThrow('deletePhoto')
    await prisma.photo.delete({ where: { id: input.id } })
    
    if (input.filename) {
      const filePath = join(process.cwd(), 'public', 'photos', input.filename)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }
    }
    
    await revalidateGallery()
    await checkpointDb()
    return { success: true }
  } catch (error) {
    console.error('Error deleting photo:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Failed to delete photo' }
  }
}

export async function reorderPhotos(input: ReorderPhotosInput): Promise<ActionResult> {
  try {
    await requireAdminOrThrow('reorderPhotos')
    const photoIds = input.photos.map((p) => p.id)
    await prisma.$transaction(
      photoIds.map((id, index) =>
        prisma.photo.update({ where: { id }, data: { order: index } })
      )
    )
    await revalidateGallery()
    await checkpointDb()
    return { success: true }
  } catch (error) {
    console.error('Error reordering photos:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Failed to reorder photos' }
  }
}

export interface SaveAllPhotosInput {
  photos: Array<{
    id: string
    filename: string
    path: string
    date: string | Date
    exifDate?: string | Date | null
    description?: string | null
    order: number
    tags?: { id: string; name: string }[]
    type?: 'image' | 'video'
    dateModified?: boolean
  }>
}

export async function saveAllPhotos(input: SaveAllPhotosInput): Promise<ActionResult> {
  try {
    await requireAdminOrThrow('saveAllPhotos')
    const ops = input.photos.map((p) =>
      prisma.photo.upsert({
        where: { id: p.id },
        update: {
          filename: p.filename,
          path: p.path,
          date: new Date(typeof p.date === 'string' ? p.date : p.date.toISOString()),
          exifDate: p.exifDate ? new Date(p.exifDate) : null,
          description: p.description,
          order: p.order,
          type: p.type || 'image',
          ...(p.tags && {
            tags: tagReplaceCreate(p.tags.map((t: { id: string; name: string }) => ({ name: t.name }))),
          }),
        },
        create: {
          id: p.id,
          filename: p.filename,
          path: p.path,
          date: new Date(typeof p.date === 'string' ? p.date : p.date.toISOString()),
          description: p.description,
          order: p.order,
          type: p.type || 'image',
        },
      })
    )
    await prisma.$transaction(ops)
    await revalidateGallery()
    await checkpointDb()
    return { success: true }
  } catch (error) {
    console.error('Error saving photos:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Failed to save photos' }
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
