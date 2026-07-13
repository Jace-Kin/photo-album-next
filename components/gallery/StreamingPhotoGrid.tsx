import { Suspense } from 'react'
import type { Photo } from '@/types'
import PhotoGridServer, { type PhotoGridServerProps } from './PhotoGridServer'

export interface StreamingPhotoGridProps extends Omit<PhotoGridServerProps, 'photos'> {
  photosPromise: Promise<Photo[]>
  fallbackCount?: number
  fallbackClassName?: string
}

function PhotoGridSkeleton({ 
  count = 12, 
  columns = 4,
  gap = 'md',
  className = '' 
}: { 
  count?: number
  columns?: 2 | 3 | 4 | 5
  gap?: 'sm' | 'md' | 'lg'
  className?: string 
}) {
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

  return (
    <div className={`grid ${COLUMN_CLASSES[columns]} ${GAP_CLASSES[gap]} p-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="aspect-square bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse relative overflow-hidden"
          style={{ animationDelay: `${i * 50}ms` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
        </div>
      ))}
    </div>
  )
}

async function PhotoGridContent({ 
  photosPromise,
  ...props 
}: StreamingPhotoGridProps) {
  const photos = await photosPromise
  
  return <PhotoGridServer photos={photos} {...props} />
}

export default function StreamingPhotoGrid({ 
  photosPromise,
  fallbackCount = 12,
  columns = 4,
  gap = 'md',
  showDescription = true,
  showTags = true,
  className = '',
  fallbackClassName = '',
  priorityCount = 4
}: StreamingPhotoGridProps) {
  return (
    <Suspense 
      fallback={
        <PhotoGridSkeleton 
          count={fallbackCount} 
          columns={columns}
          gap={gap}
          className={fallbackClassName}
        />
      }
    >
      <PhotoGridContent 
        photosPromise={photosPromise}
        columns={columns}
        gap={gap}
        showDescription={showDescription}
        showTags={showTags}
        className={className}
        priorityCount={priorityCount}
      />
    </Suspense>
  )
}

export { PhotoGridSkeleton }
