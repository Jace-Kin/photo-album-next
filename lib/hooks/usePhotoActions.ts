'use client'

import { useOptimistic, useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  updatePhoto as updatePhotoAction, 
  deletePhoto as deletePhotoAction,
  reorderPhotos as reorderPhotosAction
} from '@/lib/actions'
import { uploadPhoto as uploadPhotoAction } from '@/lib/actions/upload'
import type { Photo } from '@/types'

interface OptimisticPhoto extends Photo {
  isPending?: boolean
  isDeleting?: boolean
}

export function usePhotoActions(initialPhotos: Photo[]) {
  const router = useRouter()
  const [optimisticPhotos, setOptimisticPhotos] = useState<OptimisticPhoto[]>(initialPhotos as OptimisticPhoto[])
  const pendingRef = useRef(false)

  const updatePhoto = useCallback(async (id: string, updates: { description?: string | null; tags?: string[]; date?: string }) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setOptimisticPhotos((prev) => prev.map((p) => p.id === id ? { ...p, isPending: true } : p))

    try {
      const result = await updatePhotoAction({ id, data: { ...updates, tags: updates.tags?.map((t: string) => ({ name: t })) || undefined } })
      if (result.success && result.photo) {
        setOptimisticPhotos((prev) => prev.map((p) => p.id === id ? { ...p, ...result.photo, isPending: false } : p))
        router.refresh()
      }
    } catch (error) {
      console.error('Failed to update photo:', error)
      setOptimisticPhotos((prev) => prev.map((p) => p.id === id ? { ...p, isPending: false } : p))
    } finally {
      pendingRef.current = false
    }
  }, [router])

  const deletePhoto = useCallback(async (id: string) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setOptimisticPhotos((prev) => prev.map((p) => p.id === id ? { ...p, isDeleting: true } : p))

    try {
      const result = await deletePhotoAction({ id })
      if (result.success) {
        setOptimisticPhotos((prev) => prev.filter((p) => p.id !== id))
        router.refresh()
      }
    } catch (error) {
      console.error('Failed to delete photo:', error)
      setOptimisticPhotos((prev) => prev.map((p) => p.id === id ? { ...p, isDeleting: false } : p))
    } finally {
      pendingRef.current = false
    }
  }, [router])

  const reorderPhotos = useCallback(async (photos: OptimisticPhoto[]) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setOptimisticPhotos(photos)

    try {
      await reorderPhotosAction({ photos: photos.map((p, i) => ({ id: p.id, order: i })) })
      router.refresh()
    } catch (error) {
      console.error('Failed to reorder photos:', error)
    } finally {
      pendingRef.current = false
    }
  }, [router])

  const uploadPhoto = useCallback(async (input: { file: File; description?: string; tags?: string[]; customDate?: string }) => {
    if (pendingRef.current) return
    pendingRef.current = true

    try {
      const buffer = Buffer.from(await input.file.arrayBuffer())
      const result = await uploadPhotoAction({
        file: input.file,
        filename: input.file.name,
        buffer,
        description: input.description,
        tags: input.tags?.map((t: string) => ({ name: t })) || [],
        customDate: input.customDate,
      })
      if (result.success && result.photo) {
        setOptimisticPhotos((prev) => [{ ...result.photo!, isPending: true }, ...prev])
        router.refresh()
      }
    } catch (error) {
      console.error('Failed to upload photo:', error)
    } finally {
      pendingRef.current = false
    }
  }, [router])

  return {
    photos: optimisticPhotos,
    pending: pendingRef.current,
    updatePhoto,
    deletePhoto,
    reorderPhotos,
    uploadPhoto,
  }
}

export function usePhotoForm(initialValues?: Partial<Photo>) {
  const [values, setValues] = useState<Partial<Photo>>({
    filename: '',
    path: '',
    date: new Date(),
    description: '',
    tags: [],
    ...initialValues,
  })

  const setField = useCallback((field: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [field]: value }))
  }, [])

  return { values, setField, reset: () => setValues(initialValues || {}) }
}