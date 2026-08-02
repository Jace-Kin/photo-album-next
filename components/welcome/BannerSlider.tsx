'use client'

import { useState, useEffect, useRef, forwardRef, useImperativeHandle, useCallback, useMemo } from 'react'
import Image from 'next/image'
import type { CarouselItem } from '@/lib/services/carousel'

interface BannerSliderProps {
  items: CarouselItem[]
  interval?: number
  onIndexChange?: (index: number, mediaElement: HTMLImageElement | HTMLVideoElement | null, mediaType: 'image' | 'video') => void
}

export interface BannerSliderRef {
  getCurrentMediaElement: () => HTMLImageElement | HTMLVideoElement | null
  getCurrentIndex: () => number
  getCurrentMediaType: () => 'image' | 'video'
}

const SWIPE_THRESHOLD = 50

const BannerSlider = forwardRef<BannerSliderRef, BannerSliderProps>(
  ({ items, interval = 2000, onIndexChange }, ref) => {
    const [currentIndex, setCurrentIndex] = useState(0)
    const [mediaItems, setMediaItems] = useState<CarouselItem[]>([])
    const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null)
    const [isSwiping, setIsSwiping] = useState(false)
    const [isPaused, setIsPaused] = useState(false)
    const [loadedImages, setLoadedImages] = useState<Set<number>>(new Set())
    const [isMobile, setIsMobile] = useState(false)
    const mediaRefs = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map())
    const intervalRef = useRef<NodeJS.Timeout | null>(null)
    const isPinchingRef = useRef(false)

    useEffect(() => {
      setMediaItems(items)
      
      const checkMobile = () => {
        setIsMobile(window.innerWidth < 768)
      }
      checkMobile()
      window.addEventListener('resize', checkMobile)
            return () => window.removeEventListener('resize', checkMobile)
    }, [items])

    const effectiveInterval = useMemo(() => {
      if (typeof navigator !== 'undefined' && 'connection' in navigator) {
        const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
        if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') {
          return interval * 2
        }
      }
      return interval
    }, [interval])

    const goToNext = useCallback(() => {
      setCurrentIndex((prev) => (prev + 1) % mediaItems.length)
    }, [mediaItems.length])

    const goToPrev = useCallback(() => {
      setCurrentIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length)
    }, [mediaItems.length])

    useEffect(() => {
      if (mediaItems.length === 0 || isPaused || isSwiping) return

      intervalRef.current = setInterval(goToNext, effectiveInterval)

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
        }
      }
    }, [mediaItems.length, effectiveInterval, isPaused, isSwiping, goToNext])

    useEffect(() => {
      const currentMedia = mediaItems[currentIndex]
      if (currentMedia && onIndexChange) {
        const mediaElement = mediaRefs.current.get(currentMedia.src) || null
        onIndexChange(currentIndex, mediaElement, currentMedia.type)
      }
    }, [currentIndex, mediaItems, onIndexChange])

    useEffect(() => {
      if (loadedImages.has(currentIndex)) return
      
      const nextIndex = (currentIndex + 1) % mediaItems.length
      const preloadLink = document.createElement('link')
      preloadLink.rel = 'preload'
      preloadLink.as = 'image'
      preloadLink.href = mediaItems[nextIndex]?.src || ''
      document.head.appendChild(preloadLink)
      
      return () => {
        document.head.removeChild(preloadLink)
      }
    }, [currentIndex, loadedImages, mediaItems])

    useImperativeHandle(ref, () => ({
      getCurrentMediaElement: () => {
        const currentMedia = mediaItems[currentIndex]
        if (currentMedia) {
          return mediaRefs.current.get(currentMedia.src) || null
        }
        return null
      },
      getCurrentIndex: () => currentIndex,
      getCurrentMediaType: () => {
        const currentMedia = mediaItems[currentIndex]
        return currentMedia?.type || 'image'
      },
    }))

    const handleTouchStart = useCallback((e: React.TouchEvent) => {
      if (e.touches.length > 1) {
        isPinchingRef.current = true
        setTouchStart(null)
        setIsSwiping(false)
        setIsPaused(false)
        return
      }
      const touch = e.touches[0]
      setTouchStart({ x: touch.clientX, y: touch.clientY })
      setIsSwiping(true)
      setIsPaused(true)
    }, [])

    const handleTouchEnd = useCallback((e: React.TouchEvent) => {
      if (isPinchingRef.current) {
        isPinchingRef.current = false
        setTouchStart(null)
        setIsSwiping(false)
        setIsPaused(false)
        return
      }
      if (!touchStart) return
      
      const touch = e.changedTouches[0]
      const deltaX = touch.clientX - touchStart.x
      const absX = Math.abs(deltaX)
      
      if (absX > SWIPE_THRESHOLD) {
        if (deltaX > 0) {
          goToPrev()
        } else {
          goToNext()
        }
      }
      
      setTouchStart(null)
      setIsSwiping(false)
      setIsPaused(false)
    }, [touchStart, goToPrev, goToNext])

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
      setTouchStart({ x: e.clientX, y: e.clientY })
      setIsSwiping(true)
      setIsPaused(true)
    }, [])

    const handleMouseUp = useCallback((e: React.MouseEvent) => {
      if (!touchStart) return
      
      const deltaX = e.clientX - touchStart.x
      const absX = Math.abs(deltaX)
      
      if (absX > SWIPE_THRESHOLD) {
        if (deltaX > 0) {
          goToPrev()
        } else {
          goToNext()
        }
      }
      
      setTouchStart(null)
      setIsSwiping(false)
      setIsPaused(false)
    }, [touchStart, goToPrev, goToNext])

    const handleMouseLeave = useCallback(() => {
      if (isSwiping) {
        setTouchStart(null)
        setIsSwiping(false)
        setIsPaused(false)
      }
    }, [isSwiping])

    const handleImageLoad = useCallback((index: number) => {
      setLoadedImages(prev => new Set(prev).add(index))
    }, [])

    if (mediaItems.length === 0) {
      return (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-primary/60 animate-pulse" />
      )
    }

    return (
      <div 
        className="absolute inset-0 z-0 touch-pan-y cursor-grab active:cursor-grabbing"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        {mediaItems.map((media, index) => (
          <div
            key={media.src}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentIndex ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {media.type === 'image' ? (
              <Image
                ref={(el) => {
                  if (el) {
                    mediaRefs.current.set(media.src, el as unknown as HTMLImageElement)
                  }
                }}
                src={media.src}
                alt={`Banner ${index + 1}`}
                fill
                priority={index === 0}
                loading={index === 0 ? 'eager' : 'lazy'}
                sizes="100vw"
                quality={isMobile ? 75 : 90}
                placeholder={media.blurDataURL ? 'blur' : 'empty'}
                blurDataURL={media.blurDataURL}
                className="object-cover select-none"
                draggable={false}
                onLoad={() => handleImageLoad(index)}
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              <video
                ref={(el) => {
                  if (el) {
                    mediaRefs.current.set(media.src, el)
                  }
                }}
                src={media.src}
                poster={media.poster}
                className="w-full h-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                crossOrigin="anonymous"
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
              />
            )}
          </div>
        ))}
        <div className="absolute inset-0 bg-black/30" />
      </div>
    )
  }
)

BannerSlider.displayName = 'BannerSlider'

export default BannerSlider
