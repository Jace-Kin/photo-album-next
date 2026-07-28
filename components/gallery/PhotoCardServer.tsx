import Image from 'next/image'
import type { Photo } from '@/types'

export interface PhotoCardServerProps {
  photo: Photo
  index: number
  aspectRatio?: number
  priority?: boolean
  showDescription?: boolean
  showTags?: boolean
  className?: string
}

const PLACEHOLDER_BLUR = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJnIj48c3RvcCBvZmZzZXQ9IjIwJSIgc3RvcC1jb2xvcj0iI2Y1YjhiNyIvPjxzdG9wIG9mZnNldD0iNTAlIiBzdG9wLWNvbG9yPSIjZThhMGEwIi8+PHN0b3Agb2Zmc2V0PSI4MCUiIHN0b3AtY29sb3I9IiNmNWI4YjciLz48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48cmVjdCB3aWR0aD0iMTAiIGhlaWdodD0iMTAiIGZpbGw9IiNmMGQwZDAiIC8+PHJlY3Qgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiBmaWxsPSJ1cmwoI2cpIiAvPjwvc3ZnPg=="

function getHeightClass(aspectRatio: number): string {
  if (aspectRatio > 1.2) return 'aspect-[4/3]'
  if (aspectRatio < 0.8) return 'aspect-[3/4]'
  return 'aspect-square'
}

function formatDate(date: Date | null | undefined): string {
  if (!date) return ''
  return new Date(date).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

export default function PhotoCardServer({
  photo,
  index,
  aspectRatio = 1,
  priority = false,
  showDescription = true,
  showTags = true,
  className = ''
}: PhotoCardServerProps) {
  const heightClass = getHeightClass(aspectRatio)
  const shouldPriority = priority || index < 4
  const formattedDate = formatDate(photo.exifDate || photo.date)
  
  return (
    <div
      className="relative group overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800"
      data-photo-id={photo.id}
      data-photo-index={index}
    >
      <Image
        src={photo.path}
        alt={photo.description || photo.filename}
        fill
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        className="object-cover transition-transform duration-300 group-hover:scale-105"
        loading={shouldPriority ? 'eager' : 'lazy'}
        priority={shouldPriority}
        placeholder="blur"
        blurDataURL={PLACEHOLDER_BLUR}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      {showDescription && photo.description && (
        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <p className="text-white text-xs truncate">{photo.description}</p>
        </div>
      )}

      {showTags && photo.tags && photo.tags.length > 0 && (
        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {photo.tags.slice(0, 2).map(tag => (
            <span key={tag.id} className="px-1.5 py-0.5 bg-primary/80 text-white text-[10px] rounded-full">
              {tag.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
