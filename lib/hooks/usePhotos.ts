'use client'

import { useState, useCallback, useEffect } from 'react'
import { usePhotoStore } from '@/lib/store'
import type { Photo } from '@/types'

export function usePhotos() {
  const {
    photos: cachedPhotos,
    photosLoaded,
    photosLoading,
    setPhotos,
    setPhotosLoading,
    clearPhotosCache,
  } = usePhotoStore()

  const [error, setError] = useState<string | null>(null)

  const fetchPhotos = useCallback(async (forceRefresh = false) => {
    if (photosLoaded && !forceRefresh && cachedPhotos.length > 0) {
      return
    }

    if (photosLoading) {
      return
    }

    setPhotosLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/photos')
      if (!response.ok) throw new Error('Failed to fetch photos')
      const data = await response.json()
      setPhotos(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setError(message)
      console.error('Failed to fetch photos:', err)
    } finally {
      setPhotosLoading(false)
    }
  }, [photosLoaded, photosLoading, cachedPhotos.length, setPhotos, setPhotosLoading])

  useEffect(() => {
    fetchPhotos()
  }, [fetchPhotos])

  return {
    photos: cachedPhotos,
    photosLoaded,
    photosLoading,
    error,
    fetchPhotos,
    clearPhotosCache,
  }
}