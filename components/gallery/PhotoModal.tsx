'use client'

import { useEffect, useCallback, useState, useRef } from 'react'
import Image from 'next/image'
import { X, ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react'
import type { Photo } from '@/types'

interface AnimationOrigin {
  x: number
  y: number
  width: number
  height: number
}

interface PhotoModalProps {
  photo: Photo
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

const SWIPE_THRESHOLD = 50
const CLOSE_SWIPE_THRESHOLD = 100
const ANIMATION_DURATION = 300

export default function PhotoModal({
  photo,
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
  const [imageLoaded, setImageLoaded] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const animationOriginRef = useRef(animationOrigin)

  useEffect(() => {
    animationOriginRef.current = animationOrigin
  }, [animationOrigin])

  useEffect(() => {
    const updateWindowSize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight
      })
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
      }
    },
    [handleClose, onPrev, onNext, onAutoPlayToggle, animationState]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [handleKeyDown])

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (animationState === 'closing') return
    const touch = e.touches[0]
    setTouchStart({ x: touch.clientX, y: touch.clientY })
    setIsSwiping(true)
  }, [animationState])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStart) return
    
    const touch = e.touches[0]
    const deltaX = touch.clientX - touchStart.x
    const deltaY = touch.clientY - touchStart.y
    
    setTouchDelta({ x: deltaX, y: deltaY })
  }, [touchStart])

  const handleTouchEnd = useCallback(() => {
    if (!touchStart) return
    
    const { x: deltaX, y: deltaY } = touchDelta
    const absX = Math.abs(deltaX)
    const absY = Math.abs(deltaY)
    
    if (absY > absX && deltaY > CLOSE_SWIPE_THRESHOLD) {
      handleClose()
    } else if (absX > SWIPE_THRESHOLD) {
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

  const isVideo = photo.filename.toLowerCase().endsWith('.mp4') || photo.filename.toLowerCase().endsWith('.mov')

  const maxContainerWidth = windowSize.width * 0.9
  const maxContainerHeight = windowSize.height * 0.9
  const infoHeight = 80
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
        className="flex flex-col items-center bg-transparent max-w-[90vw] max-h-[90vh]"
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
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center w-full mt-2 sm:mt-3 px-2 sm:px-4 max-w-[90vw]">
          <p className="text-sm sm:text-base font-medium text-white text-center bg-transparent line-clamp-2">
            {photo.description || '宝宝成长记录'}
          </p>
          
          <p className="text-xs sm:text-sm text-white/70 mt-1">
            {new Date(photo.exifDate || photo.date).toLocaleDateString('zh-CN')}
          </p>
          
          <div className="flex items-center justify-center gap-2 sm:gap-4 mt-1.5 sm:mt-2">
            <button
              onClick={(e) => {
                e.stopPropagation()
                onAutoPlayToggle()
              }}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full bg-white/90 hover:bg-white text-gray-700 transition-colors touch-manipulation"
            >
              {isAutoPlaying ? <Pause size={14} className="sm:w-4 sm:h-4" /> : <Play size={14} className="sm:w-4 sm:h-4" />}
              <span className="text-xs sm:text-sm">{isAutoPlaying ? '暂停' : '播放'}</span>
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
