'use client'

import { useState, useCallback, useRef } from 'react'
import type { Photo } from '@/types'

interface AnimationOrigin {
  x: number
  y: number
  width: number
  height: number
}

interface UsePhotoModalReturn {
  isModalOpen: boolean
  currentPhotoIndex: number
  animationOrigin: AnimationOrigin | null
  photoCardRefs: React.MutableRefObject<Map<string, HTMLDivElement>>
  openModal: (index: number, photos: Photo[]) => void
  closeModal: () => void
  goToPhoto: (index: number) => void
  nextPhoto: (total: number) => void
  prevPhoto: (total: number) => void
  scrollToCurrentPhoto: (photos: Photo[]) => void
  getFirstVisiblePhotoIndex: (photos: Photo[]) => number
}

export function usePhotoModal(): UsePhotoModalReturn {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0)
  const [animationOrigin, setAnimationOrigin] = useState<AnimationOrigin | null>(null)
  const photoCardRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const getPhotoCardRect = useCallback((photoId: string): AnimationOrigin | null => {
    const photoElement = photoCardRefs.current.get(photoId)
    if (!photoElement) return null

    const rect = photoElement.getBoundingClientRect()
    return {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    }
  }, [])

  const openModal = useCallback((index: number, photos: Photo[]) => {
    const photo = photos[index]
    if (photo) {
      const rect = getPhotoCardRect(photo.id)
      setAnimationOrigin(rect)
    }
    setCurrentPhotoIndex(index)
    setIsModalOpen(true)
  }, [getPhotoCardRect])

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setAnimationOrigin(null)
  }, [])

  const goToPhoto = useCallback((index: number) => {
    setCurrentPhotoIndex(index)
  }, [])

  const nextPhoto = useCallback((total: number) => {
    // total=0 护栏:筛选收窄到零结果时取模得 NaN,会让灯箱索引失效且
    // 自动播放定时器无限续订(2026-09-30 会审 P2-4)
    if (total <= 0) return
    setCurrentPhotoIndex(prev => (prev + 1) % total)
  }, [])

  const prevPhoto = useCallback((total: number) => {
    if (total <= 0) return
    setCurrentPhotoIndex(prev => (prev - 1 + total) % total)
  }, [])

  const scrollToCurrentPhoto = useCallback((photos: Photo[]) => {
    const currentPhoto = photos[currentPhotoIndex]
    if (!currentPhoto) return
    
    const photoElement = photoCardRefs.current.get(currentPhoto.id)
    if (photoElement) {
      photoElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [currentPhotoIndex])

  const getFirstVisiblePhotoIndex = useCallback((photos: Photo[]): number => {
    if (photos.length === 0) return 0
    
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    
    let bestPhoto: { photo: Photo; top: number; left: number } | null = null
    
    for (const photo of photos) {
      const element = photoCardRefs.current.get(photo.id)
      if (!element) continue
      
      const rect = element.getBoundingClientRect()
      
      if (rect.bottom > 0 && rect.top < viewportHeight && 
          rect.right > 0 && rect.left < viewportWidth) {
        if (!bestPhoto || 
            rect.top < bestPhoto.top || 
            (rect.top === bestPhoto.top && rect.left < bestPhoto.left)) {
          bestPhoto = { photo, top: rect.top, left: rect.left }
        }
      }
    }
    
    if (bestPhoto) {
      return photos.findIndex(p => p.id === bestPhoto!.photo.id)
    }
    
    return 0
  }, [])

  return {
    isModalOpen,
    currentPhotoIndex,
    animationOrigin,
    photoCardRefs,
    openModal,
    closeModal,
    goToPhoto,
    nextPhoto,
    prevPhoto,
    scrollToCurrentPhoto,
    getFirstVisiblePhotoIndex,
  }
}
