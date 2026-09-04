'use client'

import { useState, useMemo, useEffect } from 'react'
import Image from 'next/image'
import { X, Plus, Trash2, GripVertical, Check, Search, Film } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Photo } from '@/types'
import type { CarouselItem } from '@/lib/services/carousel'

interface CarouselEditorProps {
  isOpen: boolean
  onClose: () => void
  // 当前轮播有序列表
  carouselItems: CarouselItem[]
  // 所有相册照片(供选择增加)
  allPhotos: Photo[]
  // 确认时回调:传入新的有序 photoId 数组
  onSave: (photoIds: string[]) => Promise<void>
}

export default function CarouselEditor({
  isOpen,
  onClose,
  carouselItems,
  allPhotos,
  onSave,
}: CarouselEditorProps) {
  // 编辑中的有序列表:存 photoId
  const [orderedIds, setOrderedIds] = useState<string[]>([])
  const [showPicker, setShowPicker] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // 触屏可拖(PointerSensor),键盘可达(KeyboardSensor);原生 HTML5 draggable 在触屏不触发
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // 初始化/同步:弹窗打开时从 carouselItems 重建
  useEffect(() => {
    if (isOpen) {
      setOrderedIds(carouselItems.map((c) => c.photoId))
      setShowPicker(false)
      setSearchQuery('')
    }
  }, [isOpen, carouselItems])

  // 当前轮播照片的缩略信息(从 allPhotos 匹配)
  const orderedPhotos = useMemo(() => {
    return orderedIds
      .map((id) => allPhotos.find((p) => p.id === id))
      .filter(Boolean) as Photo[]
  }, [orderedIds, allPhotos])

  // 选择器中可选的照片:不在当前轮播中的 + 搜索过滤
  const availablePhotos = useMemo(() => {
    return allPhotos
      .filter((p) => !orderedIds.includes(p.id))
      .filter((p) => {
        if (!searchQuery) return true
        const q = searchQuery.toLowerCase()
        return (
          p.filename.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)
        )
      })
  }, [allPhotos, orderedIds, searchQuery])

  const handleRemove = (photoId: string) => {
    setOrderedIds((prev) => prev.filter((id) => id !== photoId))
  }

  const handleAdd = (photoId: string) => {
    setOrderedIds((prev) => [...prev, photoId])
  }

  // dnd-kit 拖拽排序(桌面指针 + 触屏 Pointer 事件均触发)
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setOrderedIds((prev) => {
      const oldIndex = prev.indexOf(active.id as string)
      const newIndex = prev.indexOf(over.id as string)
      if (oldIndex === -1 || newIndex === -1) return prev
      return arrayMove(prev, oldIndex, newIndex)
    })
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await onSave(orderedIds)
      onClose()
    } catch (e) {
      console.error('Carousel save failed:', e)
    } finally {
      setIsSaving(false)
    }
  }

  // 视频项用已经生成好的封面缩略图展示；图片保持原 path 经 next/image 优化。
  // 注意：视频封面是已预生成的 jpg，直接走原生 <img> 加载，避开 next/image 优化器
  // 在慢盘上为大图选 w=3840 档导致实时 sharp 缩放超时的画不出问题。
  const thumbSrc = (p: Photo) => p.type === 'video' && p.thumbnailPath ? p.thumbnailPath : p.path

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-4xl mx-4 max-h-[85dvh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            管理轮播照片
          </h2>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
            title="关闭" aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 主体内容 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* 当前轮播列表 */}
          <div className="mb-2 text-sm font-medium text-gray-500 dark:text-gray-400">
            当前轮播 ({orderedIds.length} 张) · 拖动手柄调整顺序
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={orderedIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mb-6">
                {orderedPhotos.map((photo, index) => (
                  <SortableCarouselCard
                    key={photo.id}
                    photo={photo}
                    index={index}
                    thumbSrc={thumbSrc(photo)}
                    onRemove={() => handleRemove(photo.id)}
                  />
                ))}
                {/* 添加按钮卡片 */}
                <button
                  onClick={() => setShowPicker(true)}
                  className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-primary dark:hover:border-primary flex items-center justify-center text-gray-400 hover:text-primary transition-colors"
                  style={{ aspectRatio: '1' }}
                  aria-label="添加轮播照片"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </SortableContext>
          </DndContext>
          {orderedIds.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">
              轮播为空，点击上方 + 从相册选择照片添加
            </p>
          )}

          {/* 照片选择器区域 */}
          {showPicker && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  从相册选择 ({availablePhotos.length} 张可选)
                </span>
                <button
                  onClick={() => setShowPicker(false)}
                  className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  收起
                </button>
              </div>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索文件名或描述..."
                  className="w-full pl-10 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-64 overflow-y-auto">
                {availablePhotos.map((photo) => (
                  <button
                    key={photo.id}
                    onClick={() => handleAdd(photo.id)}
                    className="group relative rounded-xl overflow-hidden border-2 border-transparent hover:border-primary dark:hover:border-primary transition-all bg-gray-100 dark:bg-gray-800"
                    style={{ aspectRatio: '1' }}
                  >
                    {photo.type === 'video' ? (
                      // eslint-disable-next-line @next/next/no-img-element -- 预览缩略图(已是由 thumbSrc 计算的 web 路径),next/image 二次优化无益,原生 img 直显
                      <img
                        src={thumbSrc(photo)}
                        alt={photo.filename}
                        className="absolute inset-0 w-full h-full object-cover"
                        loading="lazy"
                        draggable={false}
                      />
                    ) : (
                      <Image
                        src={photo.path}
                        alt={photo.filename}
                        fill
                        sizes="100px"
                        className="object-cover"
                        draggable={false}
                      />
                    )}
                    {photo.type === 'video' && (
                      <span className="absolute bottom-1 left-1 bg-black/55 text-white text-[10px] font-medium rounded px-1.5 py-0.5 flex items-center gap-0.5 pointer-events-none">
                        <Film className="w-2.5 h-2.5" />
                        视频
                      </span>
                    )}
                    <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/10 transition-colors flex items-center justify-center">
                      <Plus className="w-6 h-6 text-white opacity-0 group-hover:opacity-90 drop-shadow-lg transition-opacity" />
                    </div>
                  </button>
                ))}
                {availablePhotos.length === 0 && (
                  <p className="col-span-full text-sm text-gray-400 text-center py-4">
                    {searchQuery ? '没有匹配的照片' : '所有照片都已在轮播中'}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="flex items-center justify-end gap-3 px-4 sm:px-6 py-4 border-t border-gray-200 dark:border-gray-700 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-sm font-medium"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            {isSaving ? '保存中...' : '保存轮播'}
          </button>
        </div>
      </div>
    </div>
  )
}

// 轮播卡片:dnd-kit 可排序;序号手柄即拖拽把手(PointerSensor,触屏可用),删除按钮常显。
function SortableCarouselCard({
  photo,
  index,
  thumbSrc,
  onRemove,
}: {
  photo: Photo
  index: number
  thumbSrc: string
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, aspectRatio: '1' }}
      className={`relative rounded-xl overflow-hidden border-2 transition-colors bg-gray-100 dark:bg-gray-800 ${
        isDragging ? 'border-primary/60 shadow-2xl opacity-90' : 'border-transparent hover:border-primary/50 dark:hover:border-primary/70'
      }`}
    >
      {photo.type === 'video' ? (
        // eslint-disable-next-line @next/next/no-img-element -- 预览缩略图(已是由 thumbSrc 计算的 web 路径),next/image 二次优化无益,原生 img 直显
        <img
          src={thumbSrc}
          alt={photo.filename}
          className="absolute inset-0 w-full h-full object-cover"
          loading="lazy"
          draggable={false}
        />
      ) : (
        <Image
          src={photo.path}
          alt={photo.filename}
          fill
          sizes="120px"
          className="object-cover"
          draggable={false}
        />
      )}
      {photo.type === 'video' && (
        <span className="absolute bottom-1 left-1 bg-black/55 text-white text-[10px] font-medium rounded px-1.5 py-0.5 flex items-center gap-0.5 pointer-events-none">
          <Film className="w-2.5 h-2.5" />
          视频
        </span>
      )}
      <button
        {...attributes}
        {...listeners}
        className="absolute top-1 left-1 bg-black/50 hover:bg-black/70 text-white text-xs rounded px-1.5 py-1 flex items-center gap-0.5 cursor-grab active:cursor-grabbing touch-none select-none"
        title="拖动调整顺序"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-3 h-3" />
        {index + 1}
      </button>
      <button
        onClick={onRemove}
        className="absolute top-1 right-1 p-1.5 bg-red-500/85 hover:bg-red-600 active:bg-red-700 text-white rounded-lg transition-colors touch-manipulation"
        title="从轮播移除"
        aria-label={`移除 ${photo.filename}`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
