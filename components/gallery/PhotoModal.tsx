'use client'

import { useEffect, useCallback, useState, useRef, useMemo } from 'react'
import Image from 'next/image'
import { X, ChevronLeft, ChevronRight, Play, Pause, Aperture } from 'lucide-react'
import type { Photo } from '@/types'

interface AnimationOrigin {
  x: number
  y: number
  width: number
  height: number
}

interface PhotoModalProps {
  photo: Photo
  photos: Photo[]
  preloadCount?: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  currentIndex: number
  total: number
  isAutoPlaying: boolean
  onAutoPlayToggle: () => void
  scrollToCurrentPhoto?: () => void
  animationOrigin?: AnimationOrigin | null
}

// 竖屏单手操作位移偏小,阈值按屏幕宽度自适应:小屏 40、大屏 56,兼顾灵敏与防误触。
const SWIPE_THRESHOLD = typeof window !== "undefined" && window.innerWidth < 640 ? 40 : 56
// 下滑关闭:竖屏 80 更易触发(手势自然向上/下滑距短),大屏 120 防误关。
const CLOSE_SWIPE_THRESHOLD = typeof window !== "undefined" && window.innerWidth < 640 ? 80 : 120
const ANIMATION_DURATION = 300

export default function PhotoModal({
  photo,
  photos,
  preloadCount = 3,
  onClose,
  onPrev,
  onNext,
  currentIndex,
  total,
  isAutoPlaying,
  onAutoPlayToggle,
  scrollToCurrentPhoto,
  animationOrigin,
}: PhotoModalProps) {
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 })
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null)
  const [touchDelta, setTouchDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isSwiping, setIsSwiping] = useState(false)
  const [animationState, setAnimationState] = useState<'opening' | 'open' | 'closing'>('opening')
  const [animationStyle, setAnimationStyle] = useState<React.CSSProperties | null>(null)
  // 图片是否加载完成：用于让描述/日期与图片同步淡入，避免文字先跳、图后到。
  const [imageLoaded, setImageLoaded] = useState(false)
  const [isLivePlaying, setIsLivePlaying] = useState(false)
  const [liveVideoReady, setLiveVideoReady] = useState(false)
  const liveVideoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const isPinchingRef = useRef(false)
  const animationOriginRef = useRef(animationOrigin)

  useEffect(() => {
    animationOriginRef.current = animationOrigin
  }, [animationOrigin])

  // 切换照片时重置加载态；加载完成后联动描述/日期同步淡入。
  // reset-on-prop-change:photo?.path 变化时把加载/直播态归零。功能正确,改用 key remount
  // 需在调用方传 key 并未观察到 UI 行为变化,作为本机自用项目保留此显式 effect 同步语义。
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setImageLoaded(false)
    setIsLivePlaying(false)
    setLiveVideoReady(false)
  }, [photo?.path])
  /* eslint-enable react-hooks/set-state-in-effect */

  // 预取接下来的几张模态尺寸图。复用同样的 sizes="90vw"，命中 next/image 的精确优化缓存，
  // 自动播放切换时图片已就绪，避免“前几张加载慢”且与文字同步。
  const preloadPhotos = useMemo<Photo[]>(() => {
    if (!photos || photos.length === 0) return []
    const list: Photo[] = []
    for (let i = 1; i <= preloadCount; i++) {
      const p = photos[(currentIndex + i) % photos.length]
      if (p && p.id !== photo?.id) list.push(p)
    }
    return list
  }, [photos, currentIndex, preloadCount, photo?.id])

  useEffect(() => {
    const updateWindowSize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight })
    }

    updateWindowSize()
    window.addEventListener('resize', updateWindowSize)

    return () => window.removeEventListener('resize', updateWindowSize)
  }, [])

  useEffect(() => {
    scrollToCurrentPhoto?.()
  }, [currentIndex, scrollToCurrentPhoto])

  useEffect(() => {
    if (animationState === 'opening' && animationOrigin && contentRef.current) {
      const contentRect = contentRef.current.getBoundingClientRect()
      const modalCenterX = contentRect.left + contentRect.width / 2
      const modalCenterY = contentRect.top + contentRect.height / 2
      const cardCenterX = animationOrigin.x + animationOrigin.width / 2
      const cardCenterY = animationOrigin.y + animationOrigin.height / 2

      const translateX = cardCenterX - modalCenterX
      const translateY = cardCenterY - modalCenterY

      const scaleX = animationOrigin.width / contentRect.width
      const scaleY = animationOrigin.height / contentRect.height
      const scale = Math.min(scaleX, scaleY, 0.5)

      setAnimationStyle({
        transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
        opacity: 0.8,
      })

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimationStyle({
            transform: 'translate(0, 0) scale(1)',
            opacity: 1,
            transition: `transform ${ANIMATION_DURATION}ms cubic-bezier(0.16, 1, 0.3, 1), opacity ${ANIMATION_DURATION}ms ease-out`,
          })

          setTimeout(() => {
            setAnimationState('open')
            setAnimationStyle(null)
          }, ANIMATION_DURATION)
        })
      })
    } else if (animationState === 'opening') {
      setAnimationState('open')
    }
  }, [animationState, animationOrigin])

  const handleClose = useCallback(() => {
    if (animationState === 'closing') return

    const origin = animationOriginRef.current
    if (!origin || !contentRef.current) {
      onClose()
      return
    }

    const contentRect = contentRef.current.getBoundingClientRect()
    const modalCenterX = contentRect.left + contentRect.width / 2
    const modalCenterY = contentRect.top + contentRect.height / 2
    const cardCenterX = origin.x + origin.width / 2
    const cardCenterY = origin.y + origin.height / 2

    const translateX = cardCenterX - modalCenterX
    const translateY = cardCenterY - modalCenterY

    const scaleX = origin.width / contentRect.width
    const scaleY = origin.height / contentRect.height
    const scale = Math.min(scaleX, scaleY, 0.5)

    setAnimationState('closing')
    setAnimationStyle({
      transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
      opacity: 0.3,
      transition: `transform ${ANIMATION_DURATION}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${ANIMATION_DURATION}ms ease-in`,
    })

    setTimeout(() => {
      onClose()
    }, ANIMATION_DURATION)
  }, [animationState, onClose])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (animationState === 'closing') return

      switch (e.key) {
        case 'Escape':
          handleClose()
          break
        case 'ArrowLeft':
          onPrev()
          break
        case 'ArrowRight':
          onNext()
          break
        case ' ':
          e.preventDefault()
          onAutoPlayToggle()
          break
        case 'Tab': {
          // 焦点陷阱:模态打开期间 Tab 循环限定在弹层内,防止焦点逃出到背景页面
          const root = contentRef.current
          if (!root) break
          const focusables = Array.from(
            root.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
          if (focusables.length === 0) {
            e.preventDefault()
            break
          }
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          const active = document.activeElement as HTMLElement | null
          if (e.shiftKey) {
            if (active === first || !root.contains(active)) {
              e.preventDefault()
              last.focus()
            }
          } else if (active === last || !root.contains(active)) {
            e.preventDefault()
            first.focus()
          }
          break
        }
      }
    },
    [handleClose, onPrev, onNext, onAutoPlayToggle, animationState]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    // 打开时把焦点移入弹层,键盘用户从弹层内开始 Tab;关闭后由浏览器焦点自然回落
    contentRef.current?.focus()

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [handleKeyDown])

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (animationState === 'closing') return
    if (e.touches.length > 1) {
      isPinchingRef.current = true
      setTouchStart(null)
      setTouchDelta({ x: 0, y: 0 })
      setIsSwiping(false)
      return
    }
    const touch = e.touches[0]
    setTouchStart({ x: touch.clientX, y: touch.clientY })
    setIsSwiping(true)
  }, [animationState])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (isPinchingRef.current || e.touches.length > 1) {
      isPinchingRef.current = true
      return
    }
    if (!touchStart) return

    const touch = e.touches[0]
    const deltaX = touch.clientX - touchStart.x
    const deltaY = touch.clientY - touchStart.y

    // 起手 8px 内视为抖动,不更新位移,防误触发左右切/下滑关的视觉位移。
    if (Math.abs(deltaX) < 8 && Math.abs(deltaY) < 8) return
    setTouchDelta({ x: deltaX, y: deltaY })
  }, [touchStart])

  const handleTouchEnd = useCallback(() => {
    if (isPinchingRef.current) {
      isPinchingRef.current = false
      setTouchStart(null)
      setTouchDelta({ x: 0, y: 0 })
      setIsSwiping(false)
      return
    }
    if (!touchStart) return

    const { x: deltaX, y: deltaY } = touchDelta
    const absX = Math.abs(deltaX)
    const absY = Math.abs(deltaY)

    // 主轴判定:absY > absX 垂直主轴才判下滑关,否则才判左右切,避免斜滑误关+误切。
    // 垂直主轴下滑超阈值 -> 关闭;水平主轴左右滑超阈值 -> 切换。短滑不触发(保持当前)。
    if (absY >= absX && deltaY > CLOSE_SWIPE_THRESHOLD) {
      handleClose()
    } else if (absX > absY && Math.abs(deltaX) > SWIPE_THRESHOLD) {
      if (deltaX > 0) {
        onPrev()
      } else {
        onNext()
      }
    }

    setTouchStart(null)
    setTouchDelta({ x: 0, y: 0 })
    setIsSwiping(false)
  }, [touchStart, touchDelta, handleClose, onPrev, onNext])

  const toggleLive = useCallback(() => {
    setIsLivePlaying((v) => !v)
  }, [])

  // 实况动态播放控制：切换或换片时控制内嵌 motion 视频。
  useEffect(() => {
    const v = liveVideoRef.current
    if (!v) return
    if (isLivePlaying) {
      v.muted = true
      try { v.currentTime = 0 } catch {}
      v.play().catch(() => {})
    } else {
      v.pause()
    }
  }, [isLivePlaying, photo?.id])

  const isVideo = photo.filename.toLowerCase().endsWith('.mp4') || photo.filename.toLowerCase().endsWith('.mov')

  const maxContainerWidth = windowSize.width * 0.9
  const maxContainerHeight = windowSize.height * 0.9
  // Narrow screens wrap info controls; reserve more height to avoid image overflowing them.
  const infoHeight = windowSize.height < 600 ? 110 : 80
  const maxImageHeight = maxContainerHeight - infoHeight

  const getTransformStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      willChange: 'transform, opacity',
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
    }

    if (animationStyle) {
      return { ...baseStyle, ...animationStyle }
    }

    if (isSwiping) {
      return {
        ...baseStyle,
        transform: `translateX(${touchDelta.x}px) translateY(${touchDelta.y}px)`,
        transition: 'none',
      }
    }

    return {
      ...baseStyle,
      transform: 'translateX(0) translateY(0)',
      transition: 'transform 0.3s ease-out',
    }
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 touch-pan-y"
      onClick={handleClose}
    >
      {/* 预取接下来的几张模态尺寸图，命中 next/image 同尺寸优化缓存。 */}
      <div aria-hidden className="absolute -z-50 left-[-9999px] top-0 w-px h-px overflow-hidden opacity-0 pointer-events-none">
        {preloadPhotos.map((p) => (
          <div key={p.id} className="relative w-px h-px">
            <Image
              src={p.path}
              alt=""
              fill
              sizes="90vw"
              priority
              style={{ display: 'block' }}
              draggable={false}
            />
          </div>
        ))}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation()
          handleClose()
        }}
        className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center rounded-full bg-white/90 hover:bg-white text-gray-600 transition-colors z-10 touch-manipulation"
        aria-label="关闭"
      >
        <X size={24} />
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation()
          onPrev()
        }}
        className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded-full bg-white/90 hover:bg-white text-gray-600 transition-colors z-10 touch-manipulation"
        aria-label="上一张"
      >
        <ChevronLeft size={24} className="sm:hidden" />
        <ChevronLeft size={32} className="hidden sm:block" />
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation()
          onNext()
        }}
        className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded-full bg-white/90 hover:bg-white text-gray-600 transition-colors z-10 touch-manipulation"
        aria-label="下一张"
      >
        <ChevronRight size={24} className="sm:hidden" />
        <ChevronRight size={32} className="hidden sm:block" />
      </button>

      <div
        ref={contentRef}
        tabIndex={-1}
        className="flex flex-col items-center bg-transparent max-w-[90vw] max-h-[90vh] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={getTransformStyle()}
      >
        <div
          className="relative flex items-center justify-center"
          style={{
            maxWidth: `${maxContainerWidth}px`,
            maxHeight: `${maxImageHeight}px`,
          }}
        >
          {isVideo ? (
            <video
              src={photo.path}
              className="max-w-full max-h-full object-contain bg-transparent"
              style={{
                maxWidth: `${maxContainerWidth}px`,
                maxHeight: `${maxImageHeight}px`,
              }}
              controls
              autoPlay
              playsInline
            />
          ) : (
            <div
              className="relative bg-transparent"
              style={{
                width: `${maxContainerWidth}px`,
                height: `${maxImageHeight}px`,
              }}
            >
              <Image
                src={photo.path}
                alt={photo.description || photo.filename}
                fill
                sizes="90vw"
                className="object-contain"
                priority
                draggable={false}
                onLoad={() => setImageLoaded(true)}
              />
              {photo.livePhotoVideoPath && (
                <video
                  ref={liveVideoRef}
                  src={photo.livePhotoVideoPath}
                  className={`object-contain transition-opacity duration-300 ${
                    isLivePlaying && liveVideoReady ? 'opacity-100' : 'opacity-0'
                  } pointer-events-none`}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                  loop
                  muted
                  playsInline
                  preload="none"
                  onPlaying={() => setLiveVideoReady(true)}
                  onPause={() => setLiveVideoReady(false)}
                  onEnded={() => setLiveVideoReady(false)}
                />
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center w-full mt-2 sm:mt-3 px-2 sm:px-4 max-w-[90vw]">
          {/* 描述与日期随图片加载同步淡入，避免文字先于图切换。 */}
          <p
            className={`text-sm sm:text-base font-medium text-white text-center bg-transparent line-clamp-2 transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {photo.description || "宝宝成长记录"}
          </p>

          <p
            className={`text-xs sm:text-sm text-white/70 mt-1 transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {new Date(photo.exifDate || photo.date).toLocaleDateString('zh-CN')}
          </p>

          {/* 竖屏三控件(实况/自动播放/计数)水平易溢出,允许换行+居中,避免横向滚动与按压重叠 */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mt-1.5 sm:mt-2">
            {photo.livePhotoVideoPath && !isVideo && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  toggleLive()
                }}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full transition-colors touch-manipulation ${
                  isLivePlaying ? 'bg-amber-400 text-white hover:bg-amber-500' : 'bg-white/90 hover:bg-white text-gray-700'
                }`}
              >
                <Aperture className="w-4 h-4" />
                <span className="text-xs sm:text-sm">{isLivePlaying ? '实况播放中' : '实况'}</span>
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation()
                onAutoPlayToggle()
              }}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full bg-white/90 hover:bg-white text-gray-700 transition-colors touch-manipulation"
            >
              {isAutoPlaying ? <Pause size={14} className="sm:w-4 sm:h-4" /> : <Play size={14} className="sm:w-4 sm:h-4" />}
              <span className="text-xs sm:text-sm">{isAutoPlaying ? '自动播放中' : '自动播放暂停'}</span>
            </button>

            <span className="text-xs sm:text-sm text-white/80">
              {currentIndex + 1} / {total}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
