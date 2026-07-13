'use client'

import { useCallback, useEffect } from 'react'
import { usePhotoStore } from '@/lib/store'

interface CollagePhoto {
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}

export function useCollagePhotos() {
  const {
    collagePhotos,
    collagePhotosLoaded,
    setCollagePhotos,
  } = usePhotoStore()

  const fetchCollagePhotos = useCallback(async (forceRefresh = false) => {
    if (collagePhotosLoaded && !forceRefresh && collagePhotos.length > 0) {
      return
    }

    try {
      const response = await fetch('/api/collage')
      if (!response.ok) throw new Error('Failed to fetch collage photos')
      const data = await response.json()
      setCollagePhotos(data.photos || [])
    } catch (error) {
      console.error('Failed to fetch collage photos:', error)
    }
  }, [collagePhotosLoaded, collagePhotos.length, setCollagePhotos])

  useEffect(() => {
    if (!collagePhotosLoaded) {
      fetchCollagePhotos()
    }
  }, [collagePhotosLoaded, fetchCollagePhotos])

  return {
    collagePhotos,
    collagePhotosLoaded,
    fetchCollagePhotos,
    preloadCollagePhotos: fetchCollagePhotos,
  }
}
