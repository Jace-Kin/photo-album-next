'use client'

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  memo,
  forwardRef,
} from 'react'
import Image from 'next/image'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { Photo } from '@/types'
import { useSpacing, useMasonryConfig } from '@/lib/hooks/useLayoutConfig'

const LOAD_MORE_THRESHOLD = 500
const VIRTUAL_SCROLL_OVERSCAN = 3
const ESTIMATED_ROW_HEIGHT = 250

type ColumnCount = 2 | 3 | 5

interface MasonryLayoutProps {
  photos: Photo[]
  onPhotoClick: (index: number) => void
  isEditMode: boolean
  onEditPhoto: (photoId: string) => void
  onDeletePhoto: (photoId: string) => void
  onReorder?: (photos: Photo[]) => void
}

interface PhotoWithDimensions extends Photo {
  aspectRatio: number
  height: number
}

interface MasonryItemProps {
  photo: PhotoWithDimensions
  index: number
  isEditMode: boolean
  onPhotoClick: (index: number) => void
  onEditPhoto: (photoId: string) => void
  onDeletePhoto: (photoId: string) => void
  isVisible: boolean
}

interface SortableMasonryItemProps extends MasonryItemProps {
  isDragging?: boolean
}

const SortableMasonryItem = memo(function SortableMasonryItem({
  photo,
  index,
  isEditMode,
  onPhotoClick,
  onEditPhoto,
  onDeletePhoto,
  isVisible,
}: SortableMasonryItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: photo.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`photo-card relative bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-lg cursor-pointer group ${
        isDragging ? 'shadow-2xl ring-2 ring-primary' : ''
      }`}
      onClick={() => !isEditMode && onPhotoClick(index)}
    >
      {isVisible && (
        <MasonryItemImage
          photo={photo}
          isEditMode={isEditMode}
          onEditPhoto={onEditPhoto}
          onDeletePhoto={onDeletePhoto}
          attributes={attributes}
          listeners={listeners}
        />
      )}
    </div>
  )
})

interface MasonryItemImageProps {
  photo: PhotoWithDimensions
  isEditMode: boolean
  onEditPhoto: (photoId: string) => void
  onDeletePhoto: (photoId: string) => void
  attributes?: React.HTMLAttributes<HTMLElement>
  listeners?: React.HTMLAttributes<HTMLElement>
}

const MasonryItemImage = memo(function MasonryItemImage({
  photo,
  isEditMode,
  onEditPhoto,
  onDeletePhoto,
  attributes,
  listeners,
}: MasonryItemImageProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)

  return (
    <>
      {!hasError ? (
        <div 
          className="relative w-full"
          style={{ aspectRatio: `${photo.aspectRatio}` }}
        >
          <Image
            src={photo.path}
            alt={photo.description || photo.filename}
            fill
            sizes="50vw, (min-width: 640px) 33vw, (min-width: 1024px) 20vw"
            className={`object-cover transition-opacity duration-300 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasError(true)}
          />
        </div>
      ) : (
        <div
          className="w-full flex items-center justify-center bg-gray-200 dark:bg-gray-700"
          style={{ aspectRatio: `${photo.aspectRatio}` }}
        >
          <span className="text-gray-400 text-sm">点击或拖拽上传照片</span>
        </div>
      )}

      {!isLoaded && !hasError && (
        <div
          className="absolute inset-0 bg-gray-100 dark:bg-gray-800 animate-pulse"
          style={{ aspectRatio: `${photo.aspectRatio}` }}
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
          <p className="text-sm font-medium truncate">
            {photo.description || '鐎规繂鐤傞幋鎰版毐鐠佹澘缍}'
          </p>
          <p className="text-xs opacity-80">
            {new Date(photo.exifDate || photo.date).toLocaleDateString('zh-CN')}
          </p>
        </div>
      </div>

      {isEditMode && (
        <>
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation()
                onEditPhoto(photo.id)
              }}
              className="px-3 py-1.5 bg-white rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors"
            >
              编辑
            <button
              onClick={(e) => {
                e.stopPropagation()
                if (confirm('确定要删除这张照片吗？')) {
                  onDeletePhoto(photo.id)
                }
              }}
              className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
            >
              删除
          </div>

          <div
            {...attributes}
            {...listeners}
            className="absolute top-2 left-2 p-1.5 bg-white/90 dark:bg-gray-700/90 rounded-lg cursor-grab active:cursor-grabbing shadow-md hover:bg-white dark:hover:bg-gray-600 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="w-5 h-5 text-gray-600 dark:text-gray-300" />
          </div>
        </>
      )}
    </>
  )
})

const DragOverlayItem = forwardRef<HTMLDivElement, { photo: PhotoWithDimensions }>(
  function DragOverlayItem({ photo }, ref) {
    return (
      <div
        ref={ref}
        className="photo-card relative bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-lg shadow-2xl ring-2 ring-primary opacity-90"
      >
        <div 
          className="relative w-full"
          style={{ aspectRatio: `${photo.aspectRatio}` }}
        >
          <Image
            src={photo.path}
            alt={photo.description || photo.filename}
            fill
            sizes="200px"
            className="object-cover"
          />
        </div>
      </div>
    )
  }
)

function useResponsiveColumns(): ColumnCount {
  const { columns } = useMasonryConfig()
  
  return useMemo(() => {
    if (columns >= 5) return 5
    if (columns >= 3) return 3
    return 2
  }, [columns])
}

function usePhotosWithDimensions(photos: Photo[]): PhotoWithDimensions[] {
  const [photosWithDimensions, setPhotosWithDimensions] = useState<PhotoWithDimensions[]>([])
  const aspectRatioCache = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    const processPhotos = async () => {
      const results: PhotoWithDimensions[] = []
      
      for (const photo of photos) {
        let aspectRatio = aspectRatioCache.current.get(photo.id)
        
        if (!aspectRatio) {
          aspectRatio = await new Promise<number>((resolve) => {
            const img = new window.Image()
            img.src = photo.path
            img.onload = () => {
              const ratio = img.naturalWidth / img.naturalHeight || 1
              aspectRatioCache.current.set(photo.id, ratio)
              resolve(ratio)
            }
            img.onerror = () => resolve(1)
          })
        }
        
        results.push({
          ...photo,
          aspectRatio,
          height: ESTIMATED_ROW_HEIGHT / aspectRatio,
        })
      }
      
      setPhotosWithDimensions(results)
    }

    processPhotos()
  }, [photos])

  return photosWithDimensions
}

function useVirtualScroll(
  containerRef: React.RefObject<HTMLDivElement | null>,
  photos: PhotoWithDimensions[],
  columns: ColumnCount,
  gap: number
) {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 20 })
  const scrollTopRef = useRef(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleScroll = () => {
      scrollTopRef.current = container.scrollTop
      updateVisibleRange()
    }

    const updateVisibleRange = () => {
      const scrollTop = scrollTopRef.current
      const containerHeight = container.clientHeight
      
      const startRow = Math.max(0, Math.floor(scrollTop / ESTIMATED_ROW_HEIGHT) - VIRTUAL_SCROLL_OVERSCAN)
      const endRow = Math.ceil((scrollTop + containerHeight) / ESTIMATED_ROW_HEIGHT) + VIRTUAL_SCROLL_OVERSCAN
      
      const start = startRow * columns
      const end = Math.min(endRow * columns, photos.length)
      
      setVisibleRange({ start, end })
    }

    updateVisibleRange()
    container.addEventListener('scroll', handleScroll, { passive: true })
    
    return () => container.removeEventListener('scroll', handleScroll)
  }, [containerRef, photos.length, columns])

  return visibleRange
}

function useMasonryLayout(
  photos: PhotoWithDimensions[],
  columns: ColumnCount,
  gap: number
) {
  return useMemo(() => {
    if (photos.length === 0) return { items: [], totalHeight: 0 }

    const columnHeights = Array(columns).fill(0)
    const items: Array<{
      photo: PhotoWithDimensions
      index: number
      column: number
      row: number
      top: number
      left: number
      width: number
      height: number
    }> = []

    const containerWidth = 1200
    const totalGap = gap * (columns - 1)
    const columnWidth = (containerWidth - totalGap) / columns

    photos.forEach((photo, index) => {
      const shortestColumn = columnHeights.indexOf(Math.min(...columnHeights))
      const height = columnWidth / photo.aspectRatio
      
      items.push({
        photo,
        index,
        column: shortestColumn,
        row: Math.floor(columnHeights[shortestColumn] / ESTIMATED_ROW_HEIGHT),
        top: columnHeights[shortestColumn],
        left: shortestColumn * (columnWidth + gap),
        width: columnWidth,
        height,
      })
      
      columnHeights[shortestColumn] += height + gap
    })

    const totalHeight = Math.max(...columnHeights) - gap

    return { items, totalHeight }
  }, [photos, columns, gap])
}

export default function MasonryLayout({
  photos,
  onPhotoClick,
  isEditMode,
  onEditPhoto,
  onDeletePhoto,
  onReorder,
}: MasonryLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [visibleCount, setVisibleCount] = useState(20)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [localPhotos, setLocalPhotos] = useState<Photo[]>(photos)

  const columns = useResponsiveColumns()
  const spacing = useSpacing()
  const gap = spacing.column
  const photosWithDimensions = usePhotosWithDimensions(isEditMode ? localPhotos : photos)
  const visibleRange = useVirtualScroll(containerRef, photosWithDimensions, columns, gap)

  useEffect(() => {
    setLocalPhotos(photos)
    setVisibleCount(20)
  }, [photos])

  useEffect(() => {
    if (!containerRef.current) return

    const updateWidth = () => {
      setContainerWidth(containerRef.current?.offsetWidth || 0)
    }

    updateWidth()
    const resizeObserver = new ResizeObserver(updateWidth)
    resizeObserver.observe(containerRef.current)

    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    if (!loadMoreRef.current) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 20, photos.length))
        }
      },
      { rootMargin: `${LOAD_MORE_THRESHOLD}px` }
    )

    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [photos.length])

  const visiblePhotos = useMemo(() => {
    return photosWithDimensions.slice(0, visibleCount)
  }, [photosWithDimensions, visibleCount])

  const { items, totalHeight } = useMasonryLayout(visiblePhotos, columns, gap)

  const hasMore = visibleCount < photos.length

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveId(null)

      if (over && active.id !== over.id) {
        const oldIndex = localPhotos.findIndex((p) => p.id === active.id)
        const newIndex = localPhotos.findIndex((p) => p.id === over.id)

        const newPhotos = arrayMove(localPhotos, oldIndex, newIndex)
        setLocalPhotos(newPhotos)
        onReorder?.(newPhotos)
      }
    },
    [localPhotos, onReorder]
  )

  const handleDragCancel = useCallback(() => {
    setActiveId(null)
  }, [])

  const activePhoto = useMemo(() => {
    if (!activeId) return null
    return photosWithDimensions.find((p) => p.id === activeId)
  }, [activeId, photosWithDimensions])

  if (photos.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <p className="text-lg">閺嗗倹妫ら悡褏澧</p>
          <p className="text-sm mt-2">拖拽照片可调整顺序</p>
        </div>
      </div>
    )
  }

  const gridStyle = useMemo(() => {
    const totalGap = gap * (columns - 1)
    return {
      display: 'grid',
      gridTemplateColumns: `repeat(${columns}, 1fr)`,
      gap: 'var(--spacing-column)',
      gridAutoRows: 'min-content',
      alignItems: 'start',
    }
  }, [columns, gap])

  const content = (
    <div
      ref={containerRef}
      className="w-full overflow-auto"
      style={{ maxHeight: 'calc(100vh - 200px)' }}
    >
      <div style={gridStyle}>
        {items.map(({ photo, index }) => {
          const isVisible =
            index >= visibleRange.start && index < visibleRange.end

          return (
            <SortableMasonryItem
              key={photo.id}
              photo={photo}
              index={index}
              isEditMode={isEditMode}
              onPhotoClick={onPhotoClick}
              onEditPhoto={onEditPhoto}
              onDeletePhoto={onDeletePhoto}
              isVisible={isVisible}
            />
          )
        })}
      </div>

      {hasMore && (
        <div ref={loadMoreRef} className="flex justify-center py-8">
          <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      )}
    </div>
  )

  if (isEditMode) {
    return (
      <div className="px-4 md:px-10 pb-10" style={{ paddingLeft: 'var(--spacing-container)', paddingRight: 'var(--spacing-container)' }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext
            items={visiblePhotos.map((p) => p.id)}
            strategy={verticalListSortingStrategy}
          >
            {content}
          </SortableContext>

          <DragOverlay>
            {activePhoto ? <DragOverlayItem photo={activePhoto} /> : null}
          </DragOverlay>
        </DndContext>
      </div>
    )
  }

  return (
    <div className="px-4 md:px-10 pb-10" style={{ paddingLeft: 'var(--spacing-container)', paddingRight: 'var(--spacing-container)' }}>
      {content}
    </div>
  )
}
