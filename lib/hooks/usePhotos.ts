'use client'

import { useState, useCallback, useEffect } from 'react'
import { usePhotoStore } from '@/lib/store'
import type { Photo } from '@/types'

function normalizePhotoDates(photos: any[]): Photo[] {
  return photos.map(p => ({
    ...p,
    date: p.date instanceof Date ? p.date : new Date(p.date),
    exifDate: p.exifDate ? (p.exifDate instanceof Date ? p.exifDate : new Date(p.exifDate)) : null,
    createdAt: p.createdAt instanceof Date ? p.createdAt : new Date(p.createdAt),
    updatedAt: p.updatedAt instanceof Date ? p.updatedAt : new Date(p.updatedAt),
  }))
}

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
      const normalized = normalizePhotoDates(data)
      setPhotos(normalized)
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