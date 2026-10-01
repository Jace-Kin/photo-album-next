'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, Video, Image, File, Upload, Sparkles, Loader2, Download, AlertCircle, Calendar } from 'lucide-react'
import DropZone, { isSupportedFileType } from './DropZone'
import { generateVideoThumbnail, isVideoFile } from '@/lib/utils/thumbnail'
import { uploadPhoto } from '@/lib/actions/upload'
import { friendlyAIError } from '@/lib/ai/friendly-error'
import { confirmCloudAIFirstTime, setCloudAIEnabled } from '@/lib/ai/client'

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
  enableCloudAI: boolean
  error?: string
}

export default function UploadEditPanel({ file, isOpen, onClose, onUploadComplete }: UploadEditPanelProps) {
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [newTag, setNewTag] = useState('')
  const [photoDate, setPhotoDate] = useState('')
  const [hasExifDate, setHasExifDate] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [aiStatus, setAiStatus] = useState<AIStatus>({ available: false, loading: true, progress: 0, enableCloudAI: false })
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false)
  const [isGeneratingTags, setIsGeneratingTags] = useState(false)
  const [isGeneratingThumbnail, setIsGeneratingThumbnail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentFile, setCurrentFile] = useState<File | null>(file)
  const [aiError, setAiError] = useState<{ type: 'description' | 'tags'; msg: string } | null>(null)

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
              const dateStr: string[] = []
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
          setAiStatus({ available: false, loading: false, progress: 0, enableCloudAI: false })
        }
      })
      .catch(() => {
        setAiStatus({ available: false, loading: false, progress: 0, enableCloudAI: false })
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
        setError('生成缩略图失败')
      } finally {
        setIsGeneratingThumbnail(false)
      }
    }
    return undefined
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
    // 单次触发:点 AI 生成才临时开 云端 AI 开关,生成完立即关回默认关(用完即关)。
    if (!confirmCloudAIFirstTime()) return
    setIsGeneratingDescription(true)
    setAiError(null)
    let opened = false
    try {
      opened = await setCloudAIEnabled(true)
      const response = await fetch(previewUrl!)
      const blob = await response.blob()
      const base64: string = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      const result = await fetch('/api/ai/describe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64 }),
      })
      const data = await result.json()
      if (data.success && data.content) {
        setDescription(data.content)
      } else {
        setAiError({ type: 'description', msg: friendlyAIError(data.error) })
        setTimeout(() => setAiError(null), 5000)
      }
    } catch (error) {
      setAiError({ type: 'description', msg: friendlyAIError(error instanceof Error ? error.message : String(error)) })
      setTimeout(() => setAiError(null), 5000)
    } finally {
      // 用完即关:无论生成成功失败都立即关回默认关,避免开关残留导致后续静默上传。
      if (opened) await setCloudAIEnabled(false)
      setAiStatus(prev => ({ ...prev, enableCloudAI: false, available: false }))
      setIsGeneratingDescription(false)
    }
  }

  const handleAIGenerateTags = async () => {
    if (!previewUrl || isGeneratingTags) return
    if (!confirmCloudAIFirstTime()) return
    setIsGeneratingTags(true)
    setAiError(null)
    let opened = false
    try {
      opened = await setCloudAIEnabled(true)
      const response = await fetch(previewUrl!)
      const blob = await response.blob()
      const base64: string = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      const result = await fetch('/api/ai/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64 }),
      })
      const data = await result.json()
      if (data.success && data.content) {
        const newTags = data.content.split(/[,，\s]/).map((t: string) => t.trim()).filter((t: string) => t)
        const uniqueTags = [...new Set([...tags, ...newTags])]
        setTags(uniqueTags)
      } else {
        setAiError({ type: 'tags', msg: friendlyAIError(data.error) })
        setTimeout(() => setAiError(null), 5000)
      }
    } catch (error) {
      setAiError({ type: 'tags', msg: friendlyAIError(error instanceof Error ? error.message : String(error)) })
      setTimeout(() => setAiError(null), 5000)
    } finally {
      if (opened) await setCloudAIEnabled(false)
      setAiStatus(prev => ({ ...prev, enableCloudAI: false, available: false }))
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
      setError('上传失败，请重试')
    } finally {
      setIsUploading(false)
    }
  }

  const getFileTypeIcon = () => {
    if (!currentFile) return <File size={48} className="text-gray-400" />
    
    if (currentFile.type.startsWith('image/')) {
      // eslint-disable-next-line jsx-a11y/alt-text -- lucide Image 图标组件(SVG),非 HTML <img>,规则误报
      return <Image size={48} className="text-blue-500" />
    }
    if (isVideoFile(currentFile)) {
      return <Video size={48} className="text-purple-500" />
    }
    return <File size={48} className="text-gray-400" />
  }

    const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

const getFileTypeName = () => {
    if (!currentFile) return '未知文件'
    
    if (currentFile.type.startsWith('image/')) return '图片'
    if (isVideoFile(currentFile)) return '视频'
    return '图片'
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
          {aiStatus.progress}%
        </button>
      )
    }
    
    if (aiStatus.error) {
      return (
        <button
          type="button"
          disabled
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 rounded-md"
          title={aiStatus.error}
        >
          <Download size={12} />
          AI 未配置
        </button>
      )
    }
    // key 已配置即显示"AI 生成":点击走单次触发开关(临时开 → 生成 → 立即关)。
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
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => { if (!isUploading) onClose() }}>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">编辑照片信息</h3>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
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
                      <span className="text-sm text-gray-500 dark:text-gray-400">AI 正在分析图片内容...</span>
                    </div>
                  ) : previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 上传前预览(blob/object URL),next/image 对动态 URL 优化无益且需固定尺寸,原生 img 更合适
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
                    {getFileTypeName()} · {formatFileSize(currentFile.size)}
                  </p>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setCurrentFile(null)}
                  className="text-sm text-primary hover:text-primary/80"
                >
                  替换图片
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
                  EXIF 日期
                  {hasExifDate && <span className="text-xs text-green-600 dark:text-green-400">(自动识别EXIF)</span>}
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
                    描述
                  </label>
                  {canShowAI && getAIButton('description', handleAIGenerateDescription, isGeneratingDescription)}
                </div>
                {aiError?.type === 'description' && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-1 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {aiError.msg}
                  </p>
                )}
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
                {aiError?.type === 'tags' && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-1 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {aiError.msg}
                  </p>
                )}
                <div className="flex flex-wrap gap-1 mb-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary text-xs rounded-full"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="p-1.5 -m-1 hover:text-primary/70"
                        aria-label={`删除标签 ${tag}`}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="添加标签..."
                    className="flex-1 px-2 py-1 text-sm border-none bg-transparent border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="px-3 py-1 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                  >
                    添加
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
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
                      <Loader2 size={16} className="animate-spin" />
                      上传中...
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