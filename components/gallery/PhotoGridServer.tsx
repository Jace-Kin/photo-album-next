import type { Photo } from '@/types'
import PhotoCardServer from './PhotoCardServer'

export interface PhotoGridServerProps {
  photos: Photo[]
  columns?: 2 | 3 | 4 | 5
  gap?: 'sm' | 'md' | 'lg'
  showDescription?: boolean
  showTags?: boolean
  className?: string
  priorityCount?: number
}

const GAP_CLASSES = {
  sm: 'gap-2',
  md: 'gap-4',
  lg: 'gap-6'
} as const

const COLUMN_CLASSES = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
} as const

function getRandomHeightRatio(photoId: string, index: number): number {
  let hash = 0
  for (let i = 0; i < photoId.length; i++) {
    hash = Math.imul(31, hash) + photoId.charCodeAt(i) | 0
  }
  const idRandom = ((Math.abs(hash) + 1) % 1000) / 1000
  const indexRandom = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1
  const combined = (idRandom + indexRandom) / 2
  return 0.5 + combined * 1.5
}

export default function PhotoGridServer({
  photos,
  columns = 4,
  gap = 'md',
  showDescription = true,
  showTags = true,
  className = '',
  priorityCount = 4
}: PhotoGridServerProps) {
  if (photos.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <svg
            className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <p className="text-lg font-medium">暂无照片</p>
          <p className="text-sm mt-2">璇锋坊鍔犵収鐗囧埌影集</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`grid ${COLUMN_CLASSES[columns]} ${GAP_CLASSES[gap]} p-4 ${className}`}>
      {photos.map((photo, index) => {
        const aspectRatio = getRandomHeightRatio(photo.id, index)
        return (
          <PhotoCardServer
            key={photo.id}
            photo={photo}
            index={index}
            aspectRatio={aspectRatio}
            priority={index < priorityCount}
            showDescription={showDescription}
            showTags={showTags}
          />
        )
      })}
    </div>
  )
}
