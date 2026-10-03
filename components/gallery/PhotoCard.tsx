'use client'

// 瀑布流照片卡片(从 PhotoTileGrid 抽出,2026-09-30):排序拖拽卡片 + 实况长按
// 预览 + 加载失败/超时重试。种子比例算法与浏览页瀑布流、导出相册
// (lib/export/share-album)同源,三处必须保持一致。
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Play, Aperture, Loader2, Pencil, Trash2, Heart } from 'lucide-react'
import type { Photo } from '@/types'
import { useImageQuality, useResponsive } from '@/lib/hooks'
import { useLivePhotoPress } from './useLivePhotoPress'

const MIN_HEIGHT_RATIO = 0.5
const MAX_HEIGHT_RATIO = 2.0
const LOAD_TIMEOUT_MS = 15000
const MAX_RETRIES = 2

export const CARD_BASE_HEIGHT: Record<string, number> = {
  xs: 180, sm: 200, md: 240, lg: 280, xl: 300, '2xl': 320, '3xl': 350,
}

function seededRandom(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = Math.imul(31, hash) + seed.charCodeAt(i) | 0
  }
  return ((Math.abs(hash) + 1) % 1000) / 1000
}

export function getRandomHeightRatio(photoId: string, index: number): number {
  const idRandom = seededRandom(photoId)
  const indexRandom = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1
  const combined = (idRandom + indexRandom) / 2
  return MIN_HEIGHT_RATIO + combined * (MAX_HEIGHT_RATIO - MIN_HEIGHT_RATIO)
}

export interface PhotoWithDimensions extends Photo {
  aspectRatio: number
  displayHeight: number
}

interface SortablePhotoCardProps {
  photo: PhotoWithDimensions
  index: number
  isEditMode: boolean
  onPhotoClick: (index: number) => void
  onEditPhoto: (photoId: string) => void
  onDeletePhoto: (photoId: string) => void
  onToggleFavorite?: (photoId: string, isFavorite: boolean) => void
  highlighted?: boolean
  photoCardRef?: (node: HTMLDivElement | null) => void
}

export const SortablePhotoCard = memo(function SortablePhotoCard({
  photo,
  index,
  isEditMode,
  onPhotoClick,
  onEditPhoto,
  onDeletePhoto,
  onToggleFavorite,
  highlighted = false,
  photoCardRef,
}: SortablePhotoCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: photo.id })

  const [hasError, setHasError] = useState(false)
  // 慢盘(H:)下 /_next/image 优化器冷启动时,并发优化大原图容易瞬时失败。
  // 若 onError 直接永久占位,用户看到的就是"只加载一部分,其余一直不加载"。
  // 这里做有限次自动重试(递增退避),重试时通过 key 重挂载触发全新请求;耗尽后才置错误占位。
  const [retryCount, setRetryCount] = useState(0)
  const loadedRef = useRef(false) // 图片已成功加载:不再计入超时重试
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleImageError = useCallback(() => {
    if (retryCount < MAX_RETRIES) {
      const delay = 1500 * (retryCount + 1)
      // 钳制上限(多次 onError 叠加不会越过 MAX_RETRIES),并记 ref 供卸载时清理
      errorTimerRef.current = setTimeout(() => {
        setRetryCount((c) => Math.min(c + 1, MAX_RETRIES))
      }, delay)
    } else {
      setHasError(true)
    }
  }, [retryCount])

  // 加载超时兜底:onError 只在"请求失败"时触发,但慢盘上更常见的是
  // 请求既不失败也不完成(sharp 优化大原图排队,首字节迟迟不回)——
  // 图片会一直停在 naturalWidth=0 的空白态,onError 永远不来,重试逻辑也就形同虚设。
  // 所以用 onLoad 启动计时器:超过阈值仍没加载完才主动换 key 重挂载重试。
  // 关键(2026-09-30 修复):仅在【未加载成功】时 arm 定时器——此前无论成功与否
  // 15s/30s 都会强制重挂载,248 张卡=496 次多余 /_next/image 请求,反而恶化慢盘。
  const handleImageLoad = useCallback(() => {
    loadedRef.current = true
    setHasError(false)
  }, [])
  useEffect(() => {
    if (loadedRef.current || retryCount >= MAX_RETRIES) return
    const timer = setTimeout(() => {
      setRetryCount(c => Math.min(c + 1, MAX_RETRIES))
    }, LOAD_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [retryCount])
  // 卸载时清理 error 路径的退避定时器,避免对已卸载组件 setState
  useEffect(() => () => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current)
  }, [])
  // 实况长按预览协议抽到 useLivePhotoPress(计时/播放/点击吞没)
  const hasLivePhoto = photo.type !== 'video' && !!photo.livePhotoVideoPath
  const { isLiveActive, liveVideoRef, didLongPressRef, startPress, endPress } = useLivePhotoPress({
    photo,
    hasLivePhoto,
    isEditMode,
  })
  const imageQuality = useImageQuality()
  // 视频封面两阶段升级:阶段2覆盖成 4K 后靠 updatedAt 变化破浏览器缓存重拉。
  const thumbSrc =
    photo.thumbnailPath && photo.type === 'video'
      ? `${photo.thumbnailPath}?v=${new Date(photo.updatedAt).getTime()}${retryCount > 0 ? `&r=${retryCount}` : ''}`
      : photo.thumbnailPath || photo.path
  const pendingCover = photo.type === 'video' && !photo.thumbnailPath

  const setRefs = useCallback((node: HTMLDivElement | null) => {
    setNodeRef(node)
    photoCardRef?.(node)
  }, [setNodeRef, photoCardRef])

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  }

  const { breakpoint } = useResponsive()
  const heightStyle = useMemo(() => {
    const baseHeight = CARD_BASE_HEIGHT[breakpoint] ?? CARD_BASE_HEIGHT.xs
    // 取整像素，避免 SSR/CSR 浮点字符串化精度差异触发 hydration mismatch（与 PhotoGrid.tsx 一致）。
    const height = Math.round(baseHeight / photo.aspectRatio)
    return {
      height: `${height}px`,
      minHeight: `${height}px`,
      maxHeight: `${height}px`,
    }
  }, [photo.aspectRatio, breakpoint])
  // sizes 按本项目瀑布流列数声明,并取竖屏大值对齐(竖屏列数=横屏-1:
  // xs/sm 1列~96vw, md/lg 2列48vw, xl 3列33vw, 2xl 4列25vw, 3xl 5列20vw)。
  // 旧值按横屏列数声明(50/33/25/20/16vw),手机竖屏 1 列时浏览器只给约一半位图,
  // 是网格照片发糊的主因;桌面端取竖屏值会过量供给,以少量字节换清晰度。
  // min-width 条件必须从大到小排列:浏览器取第一个命中的项,从小到大写会导致 ≥640px 恒取 33vw。
  const imageSizes = '(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 48vw, 96vw'

  return (
    <div
      ref={setRefs}
      style={{
        // 非编辑态不摊 dnd-kit 的 transform/transition/zIndex：无 DndContext 祖先时 useSortable
        // 在 SSR/CSR 返回的 shape 不一致（服务端省略 undefined 键、客户端保留），会再叠一层 hydration diff。
        ...(isEditMode ? style : {}),
        height: heightStyle.height,
      }}
      className={`photo-card relative w-full bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-lg group ${
        isDragging ? 'shadow-2xl scale-105 opacity-90' : ''
      } ${
        highlighted ? 'ring-4 ring-primary ring-offset-2 ring-offset-background shadow-lg scale-[1.02]' : ''
      }`}
      onClick={() => {
        if (didLongPressRef.current) { didLongPressRef.current = false; return }
        if (!isEditMode) onPhotoClick(index)
      }}
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
      onContextMenu={(e) => { if (hasLivePhoto) e.preventDefault() }}
    >
      {!pendingCover && photo.type === 'video' ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbSrc}
          alt={photo.description || photo.filename}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            !hasError ? 'opacity-100' : 'opacity-0'
          }`}
          loading={index < 12 ? 'eager' : 'lazy'}

          draggable={false}
          onError={handleImageError}
        />
        </>
      ) : !pendingCover && (
      <Image
        key={`${photo.id}-${retryCount}`}
        src={thumbSrc}
        alt={photo.description || photo.filename}
        fill
        sizes={imageSizes}
        quality={imageQuality}
        className={`object-cover transition-opacity duration-300 ${
          !hasError ? 'opacity-100' : 'opacity-0'
        }`}
        loading={index < 12 ? 'eager' : 'lazy'}
            priority={index < 12}
        onLoad={handleImageLoad}
        onError={handleImageError}
      />
      )}
      {!hasError && !pendingCover && photo.type === 'video' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/50 flex items-center justify-center backdrop-blur-sm shadow-md">
            <Play className="w-6 h-6 sm:w-7 sm:h-7 text-white fill-white ml-1" />
          </div>
        </div>
      )}
      {!hasError && photo.type !== 'video' && photo.livePhotoVideoPath && (
        <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-[2] pointer-events-none flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[10px] sm:text-xs font-medium leading-none">
          <Aperture className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          实况
        </div>
      )}
      {/* 收藏按钮:左上角(与右上实况徽章镜像);未收藏为淡色描边心,已收藏为实心红心。
          编辑模式隐藏,避免与拖拽手柄叠压;pointerdown 阻断冒泡,防误触卡片长按实况预览。
          触控面积不足 44px,用负 margin 伪热区(-inset)扩展点击范围而视觉尺寸不变。 */}
      {onToggleFavorite && !isEditMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleFavorite(photo.id, !photo.isFavorite)
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-[2] flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full backdrop-blur-sm text-white shadow-sm transition-all touch-manipulation active:scale-90 hover:scale-110 before:absolute before:-inset-1.5 before:content-[''] before:rounded-full ${
            photo.isFavorite
              ? 'bg-black/45 text-rose-400 hover:bg-black/60'
              : 'bg-black/30 text-white/75 hover:bg-black/50 hover:text-white'
          }`}
          aria-label={photo.isFavorite ? '取消收藏' : '收藏'}
          aria-pressed={!!photo.isFavorite}
          title={photo.isFavorite ? '取消收藏' : '收藏'}
        >
          <Heart className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${photo.isFavorite ? 'fill-rose-400' : ''}`} />
        </button>
      )}
      {/* 长按实况时叠加播放动态视频,不突破卡片范围,不拦截点击/拖拽 */}
      {hasLivePhoto && (
        <video
          ref={liveVideoRef}
          src={photo.livePhotoVideoPath!}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 pointer-events-none ${
            isLiveActive ? 'opacity-100' : 'opacity-0'
          }`}
          muted
          playsInline
          loop
          preload="none"
        />
      )}
      {(hasError || pendingCover) && (
        <div className="absolute inset-0 bg-gray-100 dark:bg-gray-800 flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center px-2">
          {pendingCover ? (
            <>
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 text-gray-400 dark:text-gray-500 animate-spin" />
              <span className="text-gray-500 dark:text-gray-400 text-[11px] sm:text-xs">封面生成中…</span>
            </>
          ) : (
            <span className="text-gray-500 dark:text-gray-400 text-sm">请添加照片到影集</span>
          )}
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="absolute bottom-0 left-0 right-0 p-2 sm:p-4 text-white">
          <p className="text-xs sm:text-sm font-medium truncate">
            {photo.description || '宝宝成长记录'}
          </p>
          <p className="text-[10px] sm:text-xs opacity-80">
          </p>
        </div>
      </div>

      {/* 编辑模式操作条:hover 设备悬停浮现;触屏(hover:none)常显——v4 的 group-hover 被
          @media(hover:hover) 门控,触屏上原方案按钮永不出现。 */}
      {isEditMode && (
        <div className="edit-actions-bar absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent flex items-end justify-center gap-2.5 pb-3 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity duration-200">
          <button
            onClick={(e) => {
              e.stopPropagation()
              onEditPhoto(photo.id)
            }}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold text-gray-900 bg-white/90 backdrop-blur-sm shadow-xl shadow-black/40 ring-1 ring-inset ring-black/10 hover:bg-white hover:scale-105 hover:shadow-black/50 hover:-translate-y-1 active:scale-95 active:translate-y-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900/40"
          >
            <Pencil className="w-4 h-4" />
            编辑
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              if (confirm('确定要删除这张照片吗？')) {
                onDeletePhoto(photo.id)
              }
            }}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold text-white bg-rose-500 shadow-xl shadow-rose-500/40 ring-1 ring-inset ring-white/20 hover:bg-rose-600 hover:scale-105 hover:shadow-rose-500/50 hover:-translate-y-1 active:scale-95 active:translate-y-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <Trash2 className="w-4 h-4" />
            删除
          </button>
        </div>
      )}

      {isEditMode && (
        <div
          {...attributes}
          {...listeners}
          className="absolute top-1 left-1 sm:top-2 sm:left-2 p-1.5 sm:p-2 rounded-xl bg-white/95 dark:bg-gray-700/90 ring-1 ring-black/10 dark:ring-white/10 shadow-lg cursor-grab active:cursor-grabbing hover:ring-primary/40 hover:scale-110 hover:bg-white dark:hover:bg-gray-600 active:scale-95 transition-all touch-none"
          title="拖动排序"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 dark:text-gray-200" />
        </div>
      )}
    </div>
  )
})