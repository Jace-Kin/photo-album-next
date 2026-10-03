'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import Image from 'next/image'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useMasonryConfig, useSpacing, useResponsive } from '@/lib/hooks'
import type { Photo } from '@/types'
// 卡片组件与种子比例算法已抽出(卡片体量大,与网格容器职责不同)
import {
  SortablePhotoCard,
  getRandomHeightRatio,
  CARD_BASE_HEIGHT,
  type PhotoWithDimensions,
} from './PhotoCard'

const LOAD_MORE_THRESHOLD = 500

interface PhotoGridProps {
  photos: Photo[]
  onPhotoClick: (index: number) => void
  isEditMode: boolean
  onEditPhoto: (photoId: string) => void
  onDeletePhoto: (photoId: string) => void
  onReorder?: (photos: Photo[]) => void
  onToggleFavorite?: (photoId: string, isFavorite: boolean) => void
  highlightedPhotoId?: string | null
  photoCardRefs?: React.MutableRefObject<Map<string, HTMLDivElement>>
}


function usePhotosWithDimensions(photos: Photo[], maxCount?: number): PhotoWithDimensions[] {
  return useMemo(() => {
    const limit = maxCount ?? photos.length
    return photos.slice(0, limit).map((photo, index) => {
      const randomRatio = getRandomHeightRatio(photo.id, index)
      const aspectRatio = randomRatio
      const displayHeight = 350 / aspectRatio
      
      return {
        ...photo,
        aspectRatio,
        displayHeight,
      }
    })
  }, [photos, maxCount])
}

function useMasonryDistribution(photos: PhotoWithDimensions[], columns: number, gap: number) {
  return useMemo(() => {
    if (photos.length === 0 || !columns || columns <= 0 || !Number.isFinite(columns)) {
      return []
    }
    
    const columnHeights = Array(columns).fill(0)
    const columnPhotos: { photo: PhotoWithDimensions; index: number; top: number }[][] = 
      Array.from({ length: columns }, () => [])
    
    photos.forEach((photo, index) => {
      const shortestColumn = columnHeights.indexOf(Math.min(...columnHeights))
      const top = columnHeights[shortestColumn]
      
      columnPhotos[shortestColumn].push({ photo, index, top })
      columnHeights[shortestColumn] += photo.displayHeight + gap
    })
    
    return columnPhotos
  }, [photos, columns, gap])
}

export default function PhotoGrid({
  photos,
  onPhotoClick,
  isEditMode,
  onEditPhoto,
  onDeletePhoto,
  onReorder,
  onToggleFavorite,
  highlightedPhotoId,
  photoCardRefs,
}: PhotoGridProps) {
  const [localPhotos, setLocalPhotos] = useState<Photo[]>(photos)
  const [visibleCount, setVisibleCount] = useState(30)
  const [activeId, setActiveId] = useState<string | null>(null)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  
  const masonryConfig = useMasonryConfig()
  const spacing = useSpacing()
  const { breakpoint: gridBreakpoint } = useResponsive()
  const photosWithDimensions = usePhotosWithDimensions(isEditMode ? localPhotos : photos, visibleCount)
  
  const visiblePhotos = useMemo(() => {
    return photosWithDimensions.slice(0, visibleCount)
  }, [photosWithDimensions, visibleCount])
  
  const columnPhotos = useMasonryDistribution(
    visiblePhotos, 
    masonryConfig.columns, 
    spacing.column
  )

  /* eslint-disable react-hooks/set-state-in-effect */
  // reset-on-prop-change:照片【集合】变化时重置 localPhotos 与 visibleCount。
  // 2026-09-30 修复:原依赖 photos 数组【引用】,而收藏/删除会 setPhotos 生成新数组
  // (filterAndSortPhotos 内部 [...result].sort() 恒返回新引用),于是用户滚到第 200 张
  // 点一下收藏,瀑布流瞬间塌回前 30 张且滚动归零。改用 id 签名,只有照片增删才重置。
  const idSignature = useMemo(() => photos.map((p) => p.id).join(','), [photos])
  useEffect(() => {
    setLocalPhotos(photos)
    setVisibleCount(30)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅 id 集合变化时重置;photos 引用变化(如收藏翻转)不重置
  }, [idSignature])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!loadMoreRef.current) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount(prev => Math.min(prev + 30, photos.length))
        }
      },
      { rootMargin: `${LOAD_MORE_THRESHOLD}px` }
    )

    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [photos.length])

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

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (over && active.id !== over.id) {
      const oldIndex = localPhotos.findIndex((p) => p.id === active.id)
      const newIndex = localPhotos.findIndex((p) => p.id === over.id)

      // 跨日期拖动锁死:仅允许在同一日(按 exifDate||date 取天精度)组内换序。
      // 不同日期不调用 setLocalPhotos,dnd-kit 自动回弹到原位,提示用户此操作不被允许。
      const dayKey = (p: Photo) => {
        const d = new Date(p.exifDate || p.date)
        return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()
      }
      const activePhoto = localPhotos[oldIndex]
      const overPhoto = localPhotos[newIndex]
      if (activePhoto && overPhoto && dayKey(activePhoto) === dayKey(overPhoto)) {
        const newPhotos = arrayMove(localPhotos, oldIndex, newIndex)
        setLocalPhotos(newPhotos)
        onReorder?.(newPhotos)
      }
    }
  }, [localPhotos, onReorder])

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
        <div className="text-center text-gray-500">
          <p className="text-lg">暂无照片</p>
          <p className="text-sm mt-2">点击上传按钮开始探索回忆</p>
        </div>
      </div>
    )
  }

  const content = (
    <div className="pb-10 w-full px-4" style={{ paddingLeft: 'var(--spacing-container)', paddingRight: 'var(--spacing-container)' }}>
      <div 
        className="flex"
        style={{ gap: 'var(--spacing-column)' }}
      >
        {columnPhotos.map((column, columnIndex) => (
          <div 
            key={columnIndex}
            className="flex-1 flex flex-col items-start"
            style={{ gap: 'var(--spacing-row)' }}
          >
            {column.map(({ photo, index }, photoIndexInColumn) => (
              <SortablePhotoCard
                key={photo.id}
                photo={photo}
                index={index}
                isEditMode={isEditMode}
                onPhotoClick={onPhotoClick}
                onEditPhoto={onEditPhoto}
                onDeletePhoto={onDeletePhoto}
                onToggleFavorite={onToggleFavorite}
                highlighted={highlightedPhotoId === photo.id}
                photoCardRef={(node) => {
                  if (!photoCardRefs) return
                  // node 为 null(卸载)时清掉 Map 条目:否则筛选掉的照片 DOM
                  // 会被 Map 长期持有不被 GC,且 getFirstVisiblePhotoIndex 会遍历游离节点
                  if (node) photoCardRefs.current.set(photo.id, node)
                  else photoCardRefs.current.delete(photo.id)
                }}
              />
            ))}
          </div>
        ))}
      </div>
      
      {hasMore && (
        <div 
          ref={loadMoreRef}
          className="flex justify-center py-8"
        >
          <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      )}
    </div>
  )

  if (isEditMode) {
    return (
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
          {activePhoto && (
            <div className="photo-card relative bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-lg shadow-2xl opacity-90">
              <div
                className="relative w-full"
                style={{
                  // 与实际卡片同源的高度公式(CARD_BASE_HEIGHT/宽高比),拖起时不再视觉跳变
                  height: `${Math.round((CARD_BASE_HEIGHT[gridBreakpoint] ?? CARD_BASE_HEIGHT.xs) / activePhoto.aspectRatio)}px`,
                }}
              >
                <Image
                  src={activePhoto.path}
                  alt={activePhoto.description || activePhoto.filename}
                  fill
                  sizes="350px"
                  className="object-cover"
                />
              </div>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    )
  }

  return content
}
