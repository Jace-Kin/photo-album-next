'use client'

import { useState, useCallback } from 'react'
import { isSupportedFileType } from '@/components/editor/DropZone'

interface UseDragUploadReturn {
  isPageDragging: boolean
  handleDragEnter: (e: React.DragEvent) => void
  handleDragOver: (e: React.DragEvent) => void
  handleDragLeave: (e: React.DragEvent) => void
  handleDrop: (e: React.DragEvent, onFileDrop: (file: File) => void) => void
}

export function useDragUpload(isEditMode: boolean): UseDragUploadReturn {
  const [isPageDragging, setIsPageDragging] = useState(false)

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isEditMode) {
      setIsPageDragging(true)
    }
  }, [isEditMode])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget === e.target) {
      setIsPageDragging(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent, onFileDrop: (file: File) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setIsPageDragging(false)

    if (!isEditMode) return

    const files = e.dataTransfer.files
    if (files.length === 0) return

    const file = files[0]
    const { supported } = isSupportedFileType(file)

    if (supported) {
      onFileDrop(file)
    }
  }, [isEditMode])

  return {
    isPageDragging,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  }
}
