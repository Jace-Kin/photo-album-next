'use server'

import { prisma, checkpointDb } from '@/lib/db'
import { unlink } from 'fs/promises'
import { existsSync } from 'fs'
import { join, resolve, sep } from 'path'
import { revalidateGallery } from './revalidation'
import type { Photo } from '@/types'
import { requireAdminOrThrow } from '@/lib/auth-guard'
import { sanitizeDescription, sanitizeTagNames } from '@/lib/utils/sanitize'
import { tagReplaceCreate, setPhotoFavorite } from '@/lib/services/photos'

// P2: 安全删除 public 下的元素材文件(web 路径如 /_videothumbs/x.jpg -> public/_videothumbs/x.jpg)。
// 防路径穿越:必须以 / 开头、不含 ..、resolve 后仍在 public 目录内。删除失败静默,不阻断删除流程。
async function safeUnlinkPublicWebPath(webPath: string | null | undefined): Promise<void> {
  if (!webPath || !webPath.startsWith('/') || webPath.includes('..')) return
  const publicRoot = resolve(process.cwd(), 'public')
  const abs = resolve(publicRoot, webPath.slice(1))
  if (abs !== publicRoot && !abs.startsWith(publicRoot + sep)) return
  try { if (existsSync(abs)) await unlink(abs) } catch { /* ignore: 文件占用/权限,不阻断 */ }
}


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

export interface SetFavoriteInput {
  id: string
  isFavorite: boolean
}

/**
 * 收藏/取消收藏。本机/内网与管理员均可操作(同 requireAdminOrThrow 的角色模型);
 * 无需 revalidate——收藏态由前端本地 state 即时同步,不影响列表内容与服务端渲染缓存。
 */
export async function setPhotoFavoriteAction(input: SetFavoriteInput): Promise<ActionResult<boolean>> {
  try {
    await requireAdminOrThrow('setPhotoFavorite')
    const value = await setPhotoFavorite(input.id, input.isFavorite)
    await checkpointDb()
    return { success: true, data: value }
  } catch (error) {
    console.error('Error setting photo favorite:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Failed to set favorite' }
  }
}

export async function updatePhoto(input: UpdatePhotoInput): Promise<PhotoActionResult> {
  try {
    const { id, data } = input
    await requireAdminOrThrow('updatePhoto')
    const row = await prisma.photo.update({
      where: { id },
      data: {
        ...(data.description !== undefined && { description: sanitizeDescription(data.description) }),
        ...(data.date && { date: new Date(data.date) }),
        // 空数组即清空标签;tagReplaceCreate 无条件 deleteMany + connectOrCreate。
        ...(data.tags !== undefined && {
          tags: tagReplaceCreate(sanitizeTagNames(data.tags)),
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
    // 先查行元数据:删 DB 后再清文件,三类元素材(原图/视频缩略图/motion 剪辑)一并清理,防孤儿。
    const row = await prisma.photo.findUnique({
      where: { id: input.id },
      select: { filename: true, thumbnailPath: true, livePhotoVideoPath: true },
    })
    await prisma.photo.delete({ where: { id: input.id } })

    const filename = row?.filename ?? input.filename
    if (filename) {
      const filePath = join(process.cwd(), 'public', 'photos', filename)
      try { if (existsSync(filePath)) await unlink(filePath) } catch { /* ignore */ }
    }
    // 视频缩略图(/_videothumbs/...)
    await safeUnlinkPublicWebPath(row?.thumbnailPath)
    // 实况动态剪辑(/_motionclips/...)
    await safeUnlinkPublicWebPath(row?.livePhotoVideoPath)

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
          description: sanitizeDescription(p.description),
          order: p.order,
          type: p.type || 'image',
          ...(p.tags && {
            tags: tagReplaceCreate(sanitizeTagNames(p.tags)),
          }),
        },
        create: {
          id: p.id,
          filename: p.filename,
          path: p.path,
          date: new Date(typeof p.date === 'string' ? p.date : p.date.toISOString()),
          description: sanitizeDescription(p.description),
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
    isFavorite: row.isFavorite,
    type: row.type as 'image' | 'video' | undefined,
    tags: row.tags?.map((rt: any) => ({ id: rt.tag.id, name: rt.tag.name })) || [],
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  }
}
