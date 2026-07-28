'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import Image from 'next/image'
import type { ImageProps } from 'next/image'
import { generatePlaceholderURL, PLACEHOLDER_COLORS, type PlaceholderColorKey } from '@/lib/images/placeholder'

export interface OptimizedImageProps extends Omit<ImageProps, 'onLoad' | 'onError'> {
  src: string
  alt: string
  fill?: boolean
  width?: number
  height?: number
  sizes?: string
  quality?: number
  className?: string
  priority?: boolean
  placeholderColor?: PlaceholderColorKey | string
  showLoadingAnimation?: boolean
  fadeInDuration?: number
  onLoad?: (event: HTMLImageElement) => void
  onError?: (error: Error) => void
  fallbackSrc?: string
  retryCount?: number
  retryDelay?: number
}

const DEFAULT_SIZES = {
  thumbnail: '(max-width: 640px) 100vw, 200px',
  card: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  full: '100vw',
  hero: '(max-width: 640px) 100vw, (max-width: 1024px) 75vw, 50vw',
} as const

const DEFAULT_BLUR_PLACEHOLDER = generatePlaceholderURL(10, 10)

function getPlaceholderColor(color?: PlaceholderColorKey | string): readonly string[] {
  if (!color) return PLACEHOLDER_COLORS.pink
  if (color in PLACEHOLDER_COLORS) {
    return PLACEHOLDER_COLORS[color as PlaceholderColorKey]
  }
  return [color, color, color]
}

function useNetworkQuality() {
  const [quality, setQuality] = useState<'high' | 'medium' | 'low'>('high')

  useEffect(() => {
    if (typeof window === 'undefined') return

    const connection = (navigator as any).connection
    if (connection) {
      const effectiveType = connection.effectiveType
      if (effectiveType === 'slow-2g' || effectiveType === '2g') {
        setQuality('low')
      } else if (effectiveType === '3g') {
        setQuality('medium')
      } else {
        setQuality('high')
      }
    }
  }, [])

  return quality
}

export default function OptimizedImage({
  src,
  alt,
  fill = false,
  width,
  height,
  sizes,
  quality = 75,
  className = '',
  priority = false,
  placeholderColor,
  showLoadingAnimation = true,
  fadeInDuration = 500,
  onLoad,
  onError,
  fallbackSrc,
  retryCount = 2,
  retryDelay = 1000,
  ...rest
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [currentRetry, setCurrentRetry] = useState(0)
  const [currentSrc, setCurrentSrc] = useState(src)
  const imgRef = useRef<HTMLImageElement>(null)

  const networkQuality = useNetworkQuality()

  const blurDataURL = useMemo(() => {
    const colors = getPlaceholderColor(placeholderColor)
    return generatePlaceholderURL(10, 10)
  }, [placeholderColor])

  const imageQuality = useMemo(() => {
    if (networkQuality === 'low') return Math.min(quality, 50)
    if (networkQuality === 'medium') return Math.min(quality, 65)
    return quality
  }, [quality, networkQuality])

  const responsiveSizes = useMemo(() => {
    if (sizes) return sizes
    if (width && width <= 200) return DEFAULT_SIZES.thumbnail
    if (fill) return DEFAULT_SIZES.full
    return DEFAULT_SIZES.card
  }, [sizes, width, fill])

  const handleLoad = useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    setIsLoading(false)
    setHasError(false)
    onLoad?.(event.currentTarget)
  }, [onLoad])

  const handleError = useCallback((error: Error) => {
    if (currentRetry < retryCount) {
      setTimeout(() => {
        setCurrentRetry(prev => prev + 1)
        setCurrentSrc(`${src}${src.includes('?') ? '&' : '?'}retry=${currentRetry + 1}`)
      }, retryDelay)
      return
    }

    setIsLoading(false)
    setHasError(true)

    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc)
      setHasError(false)
      setCurrentRetry(0)
      return
    }

    onError?.(error)
  }, [currentRetry, retryCount, retryDelay, src, fallbackSrc, currentSrc, onError])

  const handleImageError = useCallback(() => {
    handleError(new Error(`Failed to load image: ${currentSrc}`))
  }, [currentSrc, handleError])

  useEffect(() => {
    if (src !== currentSrc && !src.includes('retry=')) {
      setCurrentSrc(src)
      setIsLoading(true)
      setHasError(false)
      setCurrentRetry(0)
    }
  }, [src, currentSrc])

  if (hasError && (!fallbackSrc || currentSrc === fallbackSrc)) {
    return (
      <div
        className={`bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden ${className}`}
        style={fill ? { position: 'absolute', inset: 0 } : { width, height }}
      >
        <div className="flex flex-col items-center gap-2 text-gray-400">
          <svg
            className="w-8 h-8"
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
          <span className="text-xs">图片加载失败</span>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`relative overflow-hidden ${fill ? 'absolute inset-0' : ''}`}
      style={fill ? undefined : { width, height }}
    >
      {isLoading && showLoadingAnimation && (
        <div
          className="absolute inset-0 z-10 animate-pulse bg-gradient-to-br from-pink-100 to-pink-200 dark:from-gray-700 dark:to-gray-600"
          style={{ animationDuration: '1.5s' }}
        />
      )}

      <Image
        ref={imgRef}
        src={currentSrc}
        alt={alt}
        fill={fill}
        width={!fill ? width : undefined}
        height={!fill ? height : undefined}
        sizes={responsiveSizes}
        quality={imageQuality}
        className={`${className} transition-opacity ease-out ${
          isLoading ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          transitionDuration: `${fadeInDuration}ms`,
        }}
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        placeholder="blur"
        blurDataURL={blurDataURL || DEFAULT_BLUR_PLACEHOLDER}
        onLoad={handleLoad}
        onError={handleImageError}
        {...rest}
      />
    </div>
  )
}

export { DEFAULT_SIZES }
