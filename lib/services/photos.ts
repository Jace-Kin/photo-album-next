import { prisma, queryWithTimeout } from '@/lib/db'
import { computeFullMonths } from '@/lib/utils/growth'
import type { Photo } from '@/types'

interface RawPhotoRow {
  id: string
  filename: string
  path: string
  thumbnailPath: string | null
  livePhotoVideoPath: string | null
  date: string | Date
  exifDate: string | Date | null
  description: string | null
  order: number
  isCover: boolean
  isFavorite: boolean
  type: string
  tags: { tag: { id: string; name: string } }[]
  createdAt: string | Date
  updatedAt: string | Date
}

export async function getAllPhotos(): Promise<Photo[]> {
  try {
    const rows = await queryWithTimeout(
      prisma.photo.findMany({
        orderBy: [{ order: 'asc' }, { date: 'asc' }],
        include: { tags: { include: { tag: true } } },
      }),
      'getAllPhotos'
    )
    return rows.map(toPhotoDTO)
  } catch (error) {
    console.error('Failed to load all photos:', error)
    return []
  }
}

export async function getPhotoById(id: string): Promise<Photo | null> {
  try {
    const row = await queryWithTimeout(
      prisma.photo.findUnique({
        where: { id },
        include: { tags: { include: { tag: true } } },
      }),
      'getPhotoById'
    )
    return row ? toPhotoDTO(row) : null
  } catch (error) {
    console.error('Failed to load photo:', error)
    return null
  }
}

export async function getPhotosPaginated({
  page = 1,
  pageSize = 60,
  tag,
  dateStart,
  dateEnd,
  search,
}: {
  page?: number
  pageSize?: number
  tag?: string
  dateStart?: string
  dateEnd?: string
  search?: string
} = {}): Promise<{ photos: Photo[]; total: number }> {
  const where: Record<string, unknown> = {}
  if (tag) {
    where.tags = { some: { tag: { name: tag } } }
  }
  if (dateStart || dateEnd) {
    const dateWhere: Record<string, Date> = {}
    if (dateStart) dateWhere.gte = new Date(dateStart)
    if (dateEnd) dateWhere.lte = new Date(dateEnd)
    where.date = dateWhere
  }
  if (search) {
    where.OR = [
      { description: { contains: search } },
      { filename: { contains: search } },
    ]
  }

  const [photos, total] = await Promise.all([
    queryWithTimeout(
      prisma.photo.findMany({
        where: where as any,
        orderBy: [{ order: 'asc' }, { date: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { tags: { include: { tag: true } } },
      }),
      'findMany'
    ),
    queryWithTimeout(
      prisma.photo.count({ where: where as any }),
      'count'
    ),
  ])

  return { photos: photos.map(toPhotoDTO), total }
}

export async function getPhotosStats() {
  const [total, allTags] = await Promise.all([
    prisma.photo.count(),
    prisma.tag.findMany({ orderBy: { name: 'asc' } }),
  ])

  const first = await prisma.photo.findFirst({
    orderBy: { date: 'asc' },
    select: { date: true },
  })

  let growthMonths = 0
  if (first?.date) {
    // 月龄以"现在"为参照:溪溪在持续成长,统计的是截至今天的完整月数
    growthMonths = computeFullMonths(new Date(first.date), new Date())
  }

  return { count: total, growthMonths, tags: allTags }
}

export async function getAllTags() {
  return prisma.tag.findMany({ orderBy: { name: 'asc' } })
}

export async function createPhoto(params: {
  filename: string
  path: string
  date: string
  exifDate?: string | null
  description?: string | null
  tags?: { name: string }[]
  order?: number
  type?: string
}): Promise<Photo> {
  const { tags: tagNames = [], ...rest } = params
  const maxOrder = await prisma.photo.aggregate({ _max: { order: true } })
  const order = rest.order ?? (maxOrder._max.order ?? 0) + 1

  const row = await prisma.photo.create({
    data: {
      id: crypto.randomUUID(),
      filename: rest.filename,
      path: rest.path,
      date: new Date(rest.date),
      exifDate: rest.exifDate ? new Date(rest.exifDate) : null,
      description: rest.description,
      order,
      type: rest.type ?? 'image',
      tags: {
        create: tagNames.map((t) => ({
          tag: { connectOrCreate: { where: { name: t.name }, create: { id: crypto.randomUUID(), name: t.name } } },
        })),
      },
    },
    include: { tags: { include: { tag: true } } },
  })

  return toPhotoDTO(row)
}

export async function updatePhoto(
  id: string,
  params: { description?: string | null; tags?: { name: string }[]; date?: string }
): Promise<Photo> {
  const { tags: tagNames, ...rest } = params
  const data: Record<string, unknown> = {}
  if (rest.description !== undefined) data.description = rest.description
  if (rest.date !== undefined) data.date = new Date(rest.date)

  // 无条件替换标签:空数组即清空(修复此前仅追加、删不掉旧标签的缺陷)。
  if (tagNames !== undefined) {
    data.tags = tagReplaceCreate(tagNames) as Record<string, unknown>
  }

  const row = await prisma.photo.update({
    where: { id },
    data,
    include: { tags: { include: { tag: true } } },
  })

  return toPhotoDTO(row)
}

export async function deletePhoto(id: string): Promise<void> {
  await prisma.photo.delete({ where: { id } })
}

export async function reorderPhotos(photoIds: string[]): Promise<void> {
  await prisma.$transaction(
    photoIds.map((id, index) =>
      prisma.photo.update({ where: { id }, data: { order: index } })
    )
  )
}

export async function setCoverPhoto(id: string): Promise<void> {
  await prisma.$transaction([
    prisma.photo.updateMany({ where: { isCover: true }, data: { isCover: false } }),
    prisma.photo.update({ where: { id }, data: { isCover: true } }),
  ])
}

/** 收藏开关:幂等写入 isFavorite,返回该行最新值。行不存在抛 Prisma P2025。 */
export async function setPhotoFavorite(id: string, isFavorite: boolean): Promise<boolean> {
  const row = await prisma.photo.update({
    where: { id },
    data: { isFavorite },
    select: { isFavorite: true },
  })
  return row.isFavorite
}

function toPhotoDTO(row: RawPhotoRow): Photo {
  return {
    id: row.id,
    filename: row.filename,
    path: row.path,
    thumbnailPath: row.thumbnailPath,
    livePhotoVideoPath: row.livePhotoVideoPath,
    date: new Date(row.date),
    exifDate: row.exifDate ? new Date(row.exifDate) : null,
    description: row.description,
    order: row.order,
    isCover: row.isCover,
    isFavorite: row.isFavorite,
    type: row.type as 'image' | 'video' | undefined,
    tags: row.tags.map((rt) => ({ id: rt.tag.id, name: rt.tag.name })),
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  }
}

/**
 * 构造「无条件替换标签」的 Prisma 嵌套数据对象:先 deleteMany 清空旧标签,
 * 再按名字 connectOrCreate 新标签。空数组 => 只 deleteMany,即清空。
 * 供 services 和 actions 的 photo update 复用,杜绝「只追加不删除」「空数组不清空」两类语义缺陷。
 */
export function tagReplaceCreate(tagNames: { name: string }[]) {
  return {
    deleteMany: {},
    create: tagNames.map((t) => ({
      tag: { connectOrCreate: { where: { name: t.name }, create: { id: crypto.randomUUID(), name: t.name } } },
    })),
  }
}
