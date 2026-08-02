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
    // 仅响应真正的文件拖入;dnd-kit 的照片排序拖动不会带 'Files' 类型,
    // 否则编辑模式下拖照片排序会被误判为文件拖入,弹出'释放文件以上传'覆盖层挡住排序。
    if (isEditMode && e.dataTransfer.types.includes('Files')) {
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
    if (!e.dataTransfer.types.includes('Files')) return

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
