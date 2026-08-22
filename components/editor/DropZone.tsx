'use client'

import { useState, useCallback, useRef } from 'react'
import { Upload, Image, Video, X } from 'lucide-react'

export const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/heic',
  'image/heif',
]

export const SUPPORTED_VIDEO_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
]

export const SUPPORTED_EXTENSIONS = {
  image: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif'],
  video: ['.mp4', '.mov', '.avi', '.webm'],
}

export function isSupportedFileType(file: File): { supported: boolean; type: 'image' | 'video' | null } {
  const extension = '.' + file.name.split('.').pop()?.toLowerCase()
  
  if (SUPPORTED_IMAGE_TYPES.includes(file.type) || SUPPORTED_EXTENSIONS.image.includes(extension)) {
    return { supported: true, type: 'image' }
  }
  
  if (SUPPORTED_VIDEO_TYPES.includes(file.type) || SUPPORTED_EXTENSIONS.video.includes(extension)) {
    return { supported: true, type: 'video' }
  }
  
  return { supported: false, type: null }
}

interface DropZoneProps {
  onFileDrop: (file: File) => void
  onError?: (error: string) => void
  className?: string
}

export default function DropZone({ onFileDrop, onError, className = '' }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (files.length === 0) return

    if (files.length > 1) {
    onError?.('拖拽文件到此上传，或点击选择文件')
    }

    const file = files[0]
    const { supported, type } = isSupportedFileType(file)

    if (!supported) {
      onError?.(`不支持的文件格式: ${file.name}。支持的格式: JPG, PNG, GIF, WEBP, HEIC, HEIF, MP4, MOV, AVI, WEBM`)
      return
    }

    onFileDrop(file)
  }, [onFileDrop, onError])

  const handleClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const { supported } = isSupportedFileType(file)

    if (!supported) {
      onError?.(`不支持的文件格式: ${file.name}。支持的格式: JPG, PNG, GIF, WEBP, HEIC, HEIF, MP4, MOV, AVI, WEBM`)
      return
    }

    onFileDrop(file)
    e.target.value = ''
  }, [onFileDrop, onError])

  return (
    <div
      className={`
        relative border-2 border-dashed rounded-xl transition-all duration-200 cursor-pointer
        ${isDragging 
          ? 'border-primary bg-primary/10 scale-[1.02]' 
          : 'border-gray-300 hover:border-primary/50 hover:bg-gray-50'
        }
        ${className}
      `}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={[...SUPPORTED_EXTENSIONS.image, ...SUPPORTED_EXTENSIONS.video].join(',')}
        onChange={handleFileSelect}
        className="hidden"
      />
      
      <div className="flex flex-col items-center justify-center py-8 px-4">
        <div className={`
          w-16 h-16 rounded-full flex items-center justify-center mb-4 transition-colors
          ${isDragging ? 'bg-primary/20' : 'bg-gray-100'}
        `}>
          <Upload 
            size={32} 
            className={`transition-colors ${isDragging ? 'text-primary' : 'text-gray-400'}`}
          />
        </div>
        
        <p className="text-base font-medium text-gray-700 mb-2">
{isDragging ? '松开鼠标释放文件' : '点击或拖拽文件到这里'}
        </p>
        
        <p className="text-sm text-gray-500 mb-4">
      拖拽文件到此上传
        </p>
        
        <div className="flex flex-wrap justify-center gap-2">
          <div className="flex items-center gap-1 text-xs text-gray-400">
            {/* eslint-disable-next-line jsx-a11y/alt-text -- lucide Image 图标组件(SVG),非 next/image,规则误报 */}
            <Image size={14} />
            <span>JPG, PNG, GIF, WEBP, HEIC</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Video size={14} />
            <span>MP4, MOV, AVI, WEBM</span>
          </div>
        </div>
      </div>

      {isDragging && (
        <div className="absolute inset-0 bg-primary/5 rounded-xl pointer-events-none" />
      )}
    </div>
  )
}
