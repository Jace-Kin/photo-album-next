'use client'

import { useState, useCallback, useMemo } from 'react'
import { usePhotoStore } from '@/lib/store'
import type { Photo } from '@/types'

interface EditState {
  localPhotos: Photo[]
  pendingUploads: Map<string, File>
  pendingDeletes: Set<string>
  hasUnsavedChanges: boolean
  originalPhotos: Photo[] | null
}

interface UseGalleryEditReturn {
  editState: EditState
  startEditMode: (photos: Photo[]) => void
  exitEditMode: () => void
  updateLocalPhoto: (id: string, updates: Partial<Photo>) => void
  deleteLocalPhoto: (id: string) => void
  reorderPhotos: (newOrder: Photo[]) => void
  addPendingUpload: (tempId: string, file: File, photo: Photo) => void
  markChanged: () => void
  undoChanges: () => void
  clearEditState: () => void
}

export function useGalleryEdit(): UseGalleryEditReturn {
  const { 
    setOriginalPhotos, 
    markAsChanged, 
    clearChanges,
    originalPhotos,
    hasUnsavedChanges 
  } = usePhotoStore()
  
  const [localPhotos, setLocalPhotos] = useState<Photo[]>([])
  const [pendingUploads, setPendingUploads] = useState<Map<string, File>>(new Map())
  const [pendingDeletes, setPendingDeletes] = useState<Set<string>>(new Set())

  const startEditMode = useCallback((photos: Photo[]) => {
    setOriginalPhotos(photos)
    setLocalPhotos(photos)
    setPendingUploads(new Map())
    setPendingDeletes(new Set())
  }, [setOriginalPhotos])

  const exitEditMode = useCallback(() => {
    setLocalPhotos([])
    setPendingUploads(new Map())
    setPendingDeletes(new Set())
    clearChanges()
  }, [clearChanges])

  const updateLocalPhoto = useCallback((id: string, updates: Partial<Photo>) => {
    setLocalPhotos(prev => 
      prev.map(p => p.id === id ? { ...p, ...updates } : p)
    )
    markAsChanged()
  }, [markAsChanged])

  const deleteLocalPhoto = useCallback((id: string) => {
    setLocalPhotos(prev => prev.filter(p => p.id !== id))
    if (!id.startsWith('temp-')) {
      setPendingDeletes(prev => new Set(prev).add(id))
    }
    markAsChanged()
  }, [markAsChanged])

  const reorderPhotos = useCallback((newOrder: Photo[]) => {
    setLocalPhotos(newOrder)
    markAsChanged()
  }, [markAsChanged])

  const addPendingUpload = useCallback((tempId: string, file: File, photo: Photo) => {
    setLocalPhotos(prev => [...prev, photo])
    setPendingUploads(prev => new Map(prev).set(tempId, file))
    markAsChanged()
  }, [markAsChanged])

  const markChanged = useCallback(() => {
    markAsChanged()
  }, [markAsChanged])

  const undoChanges = useCallback(() => {
    if (originalPhotos) {
      setLocalPhotos(originalPhotos)
      setPendingUploads(new Map())
      setPendingDeletes(new Set())
    }
  }, [originalPhotos])

  const clearEditState = useCallback(() => {
    setLocalPhotos([])
    setPendingUploads(new Map())
    setPendingDeletes(new Set())
    clearChanges()
  }, [clearChanges])

  const editState: EditState = useMemo(() => ({
    localPhotos,
    pendingUploads,
    pendingDeletes,
    hasUnsavedChanges,
    originalPhotos,
  }), [localPhotos, pendingUploads, pendingDeletes, hasUnsavedChanges, originalPhotos])

  return {
    editState,
    startEditMode,
    exitEditMode,
    updateLocalPhoto,
    deleteLocalPhoto,
    reorderPhotos,
    addPendingUpload,
    markChanged,
    undoChanges,
    clearEditState,
  }
}
