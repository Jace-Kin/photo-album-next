'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { CarouselItem } from '@/lib/services/carousel'

interface GalleryWelcomeBackgroundProps {
  items: CarouselItem[]
  interval?: number
}

export default function GalleryWelcomeBackground({ items, interval = 2000 }: GalleryWelcomeBackgroundProps) {
  const mediaItems: CarouselItem[] = items
  const [currentIndex, setCurrentIndex] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % mediaItems.length)
  }, [mediaItems.length])

  useEffect(() => {
    if (mediaItems.length === 0) return

    intervalRef.current = setInterval(goToNext, interval)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [mediaItems.length, interval, goToNext])

  if (mediaItems.length === 0) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-primary/60" />
    )
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      {mediaItems.map((media, index) => (
        <div
          key={media.src}
          className={`absolute inset-0 transition-opacity duration-1500 ${
            index === currentIndex ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {media.type === 'image' ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
              src={media.src}
              alt={`Background ${index + 1}`}
              className="w-full h-full object-cover select-none"
              draggable={false}
              crossOrigin="anonymous"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
              />
            </>
          ) : (
            <video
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
      <div className="absolute inset-0 bg-white/60 dark:bg-black/70" />
    </div>
  )
}
