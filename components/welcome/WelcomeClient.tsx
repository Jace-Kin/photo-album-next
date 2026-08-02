'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { usePhotoStore } from '@/lib/store'
import { useKeyboard } from '@/lib/hooks'
import { generateGridPhotoIndices } from '@/lib/utils/gridPhotos'
import BannerSlider, { type BannerSliderRef } from '@/components/welcome/BannerSlider'
import type { CarouselItem } from '@/lib/services/carousel'
import DynamicColorTitle from '@/components/welcome/DynamicColorTitle'
import StatsDisplay from '@/components/welcome/StatsDisplay'
import ParticleOverlay from '@/components/welcome/ParticleOverlay'

interface WelcomeClientProps {
  initialStats: { count: number; growthMonths: number }
  initialCollagePhotos: {
    path: string
    filename: string
    lastModified: number
    width: number
    height: number
    orientation: 'landscape' | 'portrait' | 'square'
  }[]
  initialCarouselItems: CarouselItem[]
}

export default function WelcomeClient({ 
  initialStats, 
  initialCollagePhotos, 
  initialCarouselItems 
}: WelcomeClientProps) {
  const router = useRouter()
  const { 
    enterGallery, 
    isWelcomePage, 
    setGridPhotoIndices, 
    gridPhotoIndicesLoaded, 
    setWelcomePageReady, 
    welcomePageReady 
  } = usePhotoStore()
  
  const [photosCount] = useState(initialStats.count)
  const [growthMonths] = useState(initialStats.growthMonths)
  const bannerRef = useRef<BannerSliderRef>(null)
  const [currentMedia, setCurrentMedia] = useState<HTMLImageElement | HTMLVideoElement | null>(null)
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image')
  const [titleFontSize, setTitleFontSize] = useState<number | null>(null)
  const [subtitleFontSize, setSubtitleFontSize] = useState<number | null>(null)
  const [heightBreakpoint, setHeightBreakpoint] = useState<'short' | 'medium' | 'tall'>('tall')

  const overlayGradient = [
    { position: 0, opacity: 0.6 },
    { position: 0.5, opacity: 0.4 },
    { position: 1, opacity: 0.8 },
  ]

  useEffect(() => {
    setWelcomePageReady(true)
  }, [setWelcomePageReady])

  useEffect(() => {
    if (welcomePageReady && initialCollagePhotos.length > 0 && !gridPhotoIndicesLoaded) {
      const indices = generateGridPhotoIndices(initialCollagePhotos)
      setGridPhotoIndices(indices)
    }
  }, [welcomePageReady, initialCollagePhotos, gridPhotoIndicesLoaded, setGridPhotoIndices])

  const handleIndexChange = useCallback((_index: number, mediaElement: HTMLImageElement | HTMLVideoElement | null, mediaType: 'image' | 'video') => {
    if (mediaElement) {
      setCurrentMedia(mediaElement)
      setMediaType(mediaType)
    }
  }, [])

  useEffect(() => {
    const media = bannerRef.current?.getCurrentMediaElement()
    const type = bannerRef.current?.getCurrentMediaType()
    if (media) {
      setCurrentMedia(media)
      setMediaType(type || 'image')
    }
  }, [])

  useEffect(() => {
    const calculateAndSetSpacing = () => {
      const getComputedCSSValue = (cssVarName: string): number => {
        const tempDiv = document.createElement('div')
        tempDiv.style.cssText = `font-size: var(${cssVarName}); position: absolute; visibility: hidden; pointer-events: none;`
        document.documentElement.appendChild(tempDiv)
        const computedSize = window.getComputedStyle(tempDiv).fontSize
        document.documentElement.removeChild(tempDiv)
        if (computedSize) {
          const parsed = parseFloat(computedSize)
          if (!isNaN(parsed) && parsed > 0) {
            return parsed
          }
        }
        return 0
      }
      
      const titleFontSize = getComputedCSSValue('--font-size-hero-title')
      const subtitleFontSize = getComputedCSSValue('--font-size-hero-subtitle')
      
      setTitleFontSize(titleFontSize || 48)
      setSubtitleFontSize(subtitleFontSize || 16)
      
      const vh = window.innerHeight
      if (vh < 500) {
        setHeightBreakpoint('short')
      } else if (vh < 700) {
        setHeightBreakpoint('medium')
      } else {
        setHeightBreakpoint('tall')
      }
    }
    
    calculateAndSetSpacing()
    window.addEventListener('resize', calculateAndSetSpacing)
    return () => window.removeEventListener('resize', calculateAndSetSpacing)
  }, [])

  const handleEnterGallery = () => {
    enterGallery()
    router.push('/gallery')
  }

  useKeyboard({
    onEnter: handleEnterGallery,
    enabled: isWelcomePage,
  })

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <BannerSlider ref={bannerRef} items={initialCarouselItems} onIndexChange={handleIndexChange} />
      
      <div className="absolute inset-0 bg-gradient-welcome z-10" />
      
      <ParticleOverlay count={20} minSize={2} maxSize={5} minOpacity={0.08} maxOpacity={0.2} />
      
      <div className="welcome-content-wrapper absolute inset-0 z-20">
        <div className="welcome-title-section">
          <DynamicColorTitle
            text="XI XI'S GROWTH JOURNEY"
            as="h1"
            mediaElement={currentMedia}
            mediaType={mediaType}
            fontSize="var(--font-size-hero-title)"
            fontFamily="Gilroy, sans-serif"
            overlayGradient={overlayGradient}
            fullScreen
            allowWrap
            lineSpacing={titleFontSize ? titleFontSize * 0.1 : undefined}
          />
          
          <div className="welcome-title-gap">
            <DynamicColorTitle
              text="成长影集 · 珍贵瞬间 · 永恒回忆"
              as="p"
              mediaElement={currentMedia}
              mediaType={mediaType}
              fontSize="var(--font-size-hero-subtitle)"
              className="text-sm text-gray-600 dark:text-gray-400"
              overlayGradient={overlayGradient}
              fullWidth
            />
          </div>
        </div>
        
        <div className="welcome-bottom-section">
          <div className="welcome-stats-wrapper">
            <StatsDisplay count={photosCount} months={growthMonths} />
          </div>
          
          <button
            onClick={handleEnterGallery}
            className="welcome-enter-button group"
          >
            <span className="relative z-10">开启时光之旅</span>
            <svg 
              className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 transition-transform duration-300 group-hover:translate-x-1" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M13 7l5 5m0 0l-5 5m5-5H6" 
              />
            </svg>
            
            <div className="absolute inset-0 rounded-full bg-gradient-to-r from-primary/0 via-primary/20 to-primary/0 
                            opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          </button>
          
          <p className="welcome-description-1">
            从第一声啼哭到现在的每一个笑容，{photosCount}个瞬间记录着溪溪的成长轨迹。          </p>
          <p className="welcome-description-2">
            这些照片不仅是时间的印记，更是我们心中最珍贵的宝藏。          </p>
          
          <p className="welcome-hint">
            按 Enter 键进入          </p>
        </div>
      </div>
    </div>
  )
}
