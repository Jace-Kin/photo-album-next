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
      className={`relative group overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800 ${heightClass} ${className}`}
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
        placeholder="empty"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      {showDescription && (photo.description || formattedDate) && (
        <div className="absolute bottom-0 left-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {photo.description && (
            <p className="text-sm text-white font-medium truncate drop-shadow-lg">
              {photo.description}
            </p>
          )}
          {formattedDate && (
            <p className="text-xs text-white/80 mt-0.5 drop-shadow">
              {formattedDate}
            </p>
          )}
        </div>
      )}

      {showTags && photo.tags && photo.tags.length > 0 && (
        <div className="absolute top-2 right-2 flex flex-wrap gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {photo.tags.slice(0, 3).map(tag => (
            <span
              key={tag.id}
              className="px-2 py-0.5 text-[10px] bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-full text-gray-700 dark:text-gray-200 shadow-sm"
            >
              {tag.name}
            </span>
          ))}
          {photo.tags.length > 3 && (
            <span className="px-2 py-0.5 text-[10px] bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-full text-gray-500 dark:text-gray-400 shadow-sm">
              +{photo.tags.length - 3}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
