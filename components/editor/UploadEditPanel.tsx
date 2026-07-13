'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, Video, Image, File, Upload, Sparkles, Loader2, Download, AlertCircle, Calendar } from 'lucide-react'
import DropZone, { isSupportedFileType } from './DropZone'
import { generateVideoThumbnail, isVideoFile } from '@/lib/utils/thumbnail'
import { uploadPhoto } from '@/lib/actions/upload'

interface UploadEditPanelProps {
  file: File | null
  isOpen: boolean
  onClose: () => void
  onUploadComplete?: () => void
}

interface AIStatus {
  available: boolean
  loading: boolean
  progress: number
}

export default function UploadEditPanel({ file, isOpen, onClose, onUploadComplete }: UploadEditPanelProps) {
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [newTag, setNewTag] = useState('')
  const [photoDate, setPhotoDate] = useState('')
  const [hasExifDate, setHasExifDate] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [aiStatus, setAiStatus] = useState<AIStatus>({ available: false, loading: true, progress: 0 })
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false)
  const [isGeneratingTags, setIsGeneratingTags] = useState(false)
  const [isGeneratingThumbnail, setIsGeneratingThumbnail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentFile, setCurrentFile] = useState<File | null>(file)

  const getTodayDate = () => {
    const today = new Date()
    const year = today.getFullYear()
    const month = String(today.getMonth() + 1).padStart(2, '0')
    const day = String(today.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const extractExifDate = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith('image/')) return null
    
    try {
      const arrayBuffer = await file.arrayBuffer()
      const view = new DataView(arrayBuffer)
      
      if (view.getUint16(0, false) !== 0xFFD8) return null
      
      let offset = 2
      while (offset < view.byteLength) {
        const marker = view.getUint16(offset, false)
        offset += 2
        
        if (marker === 0xFFE1) {
          const exifHeader = view.getUint32(offset + 2, false)
          if (exifHeader !== 0x45786966) {
            offset += view.getUint16(offset, false)
            continue
          }
          
          const tiffOffset = offset + 8
          const bigEndian = view.getUint16(tiffOffset, false) === 0x4D4D
          
          const ifdOffset = view.getUint32(tiffOffset + 4, bigEndian)
          let entryOffset = tiffOffset + ifdOffset
          
          const numEntries = view.getUint16(entryOffset, bigEndian)
          entryOffset += 2
          
          for (let i = 0; i < numEntries; i++) {
            const tag = view.getUint16(entryOffset, bigEndian)
            
            if (tag === 0x9003 || tag === 0x0132) {
              const valueOffset = view.getUint32(entryOffset + 8, bigEndian)
              const dateStr = []
              for (let j = 0; j < 19; j++) {
                dateStr.push(String.fromCharCode(view.getUint8(tiffOffset + valueOffset + j)))
              }
              const match = dateStr.join('').match(/(\d{4}):(\d{2}):(\d{2})/)
              if (match) {
                return `${match[1]}-${match[2]}-${match[3]}`
              }
            }
            
            entryOffset += 12
          }
        }
        
        if (marker === 0xFFDA) break
        offset += view.getUint16(offset, false)
      }
    } catch (e) {
      console.error('Error reading EXIF:', e)
    }
    
    return null
  }

  useEffect(() => {
    fetch('/api/ai/status')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setAiStatus(data.status)
        } else {
          setAiStatus({ available: false, loading: false, progress: 0 })
        }
      })
      .catch(() => {
        setAiStatus({ available: false, loading: false, progress: 0 })
      })
  }, [])

  useEffect(() => {
    if (file) {
      setCurrentFile(file)
    }
  }, [file])

  const generatePreview = useCallback(async (file: File) => {
    setPreviewUrl(null)
    setError(null)
    setIsGeneratingThumbnail(false)

    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    } else if (isVideoFile(file)) {
      setIsGeneratingThumbnail(true)
      try {
        const result = await generateVideoThumbnail(file, {
          time: 0,
          maxWidth: 640,
          maxHeight: 480,
          quality: 0.8
        })
        setPreviewUrl(result.dataUrl)
      } catch (err) {
        console.error('Failed to generate video thumbnail:', err)
        setError('无法生成视频缩略图')
      } finally {
        setIsGeneratingThumbnail(false)
      }
    }
  }, [])

  useEffect(() => {
    if (currentFile) {
      setDescription('')
      setTags([])
      setNewTag('')
      generatePreview(currentFile)
      
      extractExifDate(currentFile).then(exifDate => {
        if (exifDate) {
          setPhotoDate(exifDate)
          setHasExifDate(true)
        } else {
          setPhotoDate(getTodayDate())
          setHasExifDate(false)
        }
      })
    }
  }, [currentFile, generatePreview])

  useEffect(() => {
    if (!isOpen) {
      setDescription('')
      setTags([])
      setNewTag('')
      setPhotoDate('')
      setHasExifDate(false)
      setPreviewUrl(null)
      setError(null)
      setCurrentFile(null)
    }
  }, [isOpen])

  const handleFileDrop = useCallback((droppedFile: File) => {
    const { supported } = isSupportedFileType(droppedFile)
    if (supported) {
      setCurrentFile(droppedFile)
    }
  }, [])

  const handleError = useCallback((errorMessage: string) => {
    setError(errorMessage)
    setTimeout(() => setError(null), 5000)
  }, [])

  const handleAddTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags([...tags, newTag.trim()])
      setNewTag('')
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddTag()
    }
  }

  const handleAIGenerateDescription = async () => {
    if (!previewUrl || isGeneratingDescription) return
    
    setIsGeneratingDescription(true)
    try {
      const response = await fetch(previewUrl)
      const blob = await response.blob()
      const reader = new FileReader()
      
      reader.onload = async () => {
        const base64 = reader.result as string
        const result = await fetch('/api/ai/describe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64 }),
        })
        const data = await result.json()
        
        if (data.success && data.content) {
          setDescription(data.content)
        } else {
          console.error('AI 生成描述失败:', data.error)
        }
      }
      
      reader.readAsDataURL(blob)
    } catch (error) {
      console.error('AI 生成描述失败:', error)
    } finally {
      setIsGeneratingDescription(false)
    }
  }

  const handleAIGenerateTags = async () => {
    if (!previewUrl || isGeneratingTags) return
    
    setIsGeneratingTags(true)
    try {
      const response = await fetch(previewUrl)
      const blob = await response.blob()
      const reader = new FileReader()
      
      reader.onload = async () => {
        const base64 = reader.result as string
        const result = await fetch('/api/ai/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64 }),
        })
        const data = await result.json()
        
        if (data.success && data.content) {
tent.split(/[,，]/).map((t: string) => t.trim()).filter((t: string) => t)
          const uniqueTags = [...new Set([...tags, ...newTags])]
          setTags(uniqueTags)
        } else {
          console.error('AI 生成标签失败:', data.error)
        }
      }
      
      reader.readAsDataURL(blob)
    } catch (error) {
      console.error('AI 生成标签失败:', error)
    } finally {
      setIsGeneratingTags(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentFile || isUploading) return
    
    setIsUploading(true)
    try {
      const result = await uploadPhoto({
        file: currentFile,
        description,
        tags,
        customDate: photoDate
      })
      
      if (result.success) {
        onUploadComplete?.()
        onClose()
      } else {
        setError(result.error || '上传失败')
      }
    } catch (error) {
      console.error('Upload failed:', error)
      setError('上传失败锛岃重试')
    } finally {
      setIsUploading(false)
    }
  }

  const getFileTypeIcon = () => {
    if (!currentFile) return <File size={48} className="text-gray-400" />
    
    if (currentFile.type.startsWith('image/')) {
      return <Image size={48} className="text-blue-500" />
    }
    if (isVideoFile(currentFile)) {
      return <Video size={48} className="text-purple-500" />
    }
    return <File size={48} className="text-gray-400" />
  }

  const getFileTypeName = () => {
    if (!currentFile) return '未知类型'
    
    if (currentFile.type.startsWith('image/')) return '图片'
    if (isVideoFile(currentFile)) return '视频'
    return '文件'
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getAIButton = (type: 'description' | 'tags', onClick: () => void, isLoading: boolean) => {
    if (aiStatus.loading) {
      return (
        <button
          type="button"
          disabled
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 rounded-md"
        >
          <Loader2 size={12} className="animate-spin" />
          加载中{aiStatus.progress}%
        </button>
      )
    }
    
    if (!aiStatus.available) {
      return (
        <button
          type="button"
          disabled
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 rounded-md"
          title="AI 模型正在后台加载，请稍后再试"
        >
          <Download size={12} />
          AI 加载中..
        </button>
      )
    }
    
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={isLoading}
        className="flex items-center gap-1 px-2 py-1 text-xs text-primary hover:bg-primary/10 rounded-md transition-colors disabled:opacity-50"
      >
        {isLoading ? (
          <>
            <Loader2 size={12} className="animate-spin" />
            生成中..
          </>
        ) : (
          <>
            <Sparkles size={12} />
            AI {type === 'description' ? '生成' : '推荐'}
          </>
        )}
      </button>
    )
  }

  const canShowAI = currentFile?.type.startsWith('image/')

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">上传文件</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-red-600 dark:text-red-400 text-sm">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {currentFile ? (
            <>
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden bg-gray-50 dark:bg-gray-900">
                <div className="aspect-video flex items-center justify-center bg-gray-100 dark:bg-gray-800 relative">
                  {isGeneratingThumbnail ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 size={32} className="text-primary animate-spin" />
                      <span className="text-sm text-gray-500 dark:text-gray-400">生成缂╃暐鍥..</span>
                    </div>
                  ) : previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      {getFileTypeIcon()}
                      <span className="text-sm text-gray-500 dark:text-gray-400">{getFileTypeName()}</span>
                    </div>
                  )}
                  {isVideoFile(currentFile) && previewUrl && (
                    <div className="absolute top-2 right-2 px-2 py-1 bg-purple-500/80 text-white text-xs rounded-full flex items-center gap-1">
                      <Video size={12} />
                      视频
                    </div>
                  )}
                </div>
                <div className="p-3 border-t border-gray-200 dark:border-gray-700">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate" title={currentFile.name}>
                    {currentFile.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {getFileTypeName()} 路 {formatFileSize(currentFile.size)}
                  </p>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setCurrentFile(null)}
                  className="text-sm text-primary hover:text-primary/80"
                >
                  閫夋嫨鍏朵粬文件
                </button>
              </div>
            </>
          ) : (
            <DropZone
              onFileDrop={handleFileDrop}
              onError={handleError}
            />
          )}

          {currentFile && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <span className="flex items-center gap-1">
                    <Calendar size={14} />
                    拍摄日期
                    {hasExifDate && <span className="text-xs text-green-600 dark:text-green-400">(来自EXIF)</span>}
                  </span>
                </label>
                <input
                  type="date"
                  value={photoDate}
                  onChange={(e) => {
                    setPhotoDate(e.target.value)
                    setHasExifDate(false)
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    鎻忚堪
                  </label>
                  {canShowAI && getAIButton('description', handleAIGenerateDescription, isGeneratingDescription)}
                </div>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="添加描述..."
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    标签
                  </label>
                  {canShowAI && getAIButton('tags', handleAIGenerateTags, isGeneratingTags)}
                </div>
                <div className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 bg-gray-50 dark:bg-gray-900">
                  <div className="flex flex-wrap gap-2 mb-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-primary/20 text-primary rounded-full text-sm"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-primary/70"
                        >
                          <X size={14} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="娣诲姞标签..."
                    className="w-full px-2 py-1 text-sm border-none bg-transparent focus:outline-none text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">按回车添加标签</p>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isUploading}
                  className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      上传中..
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      上传
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
