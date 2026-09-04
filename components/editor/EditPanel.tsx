'use client'

import { useState, useEffect } from 'react'
import { X, Lock, Unlock, Sparkles, Loader2, Download, AlertCircle } from 'lucide-react'
import type { Photo } from '@/types'
import { formatDate } from '@/lib/utils'
import { friendlyAIError } from '@/lib/ai/friendly-error'
import { confirmCloudAIFirstTime, setCloudAIEnabled } from '@/lib/ai/client'

interface EditPanelProps {
  photo: Photo | undefined
  onSave: (data: { date: string; description: string; tags: string[] }) => void
  onClose: () => void
}

interface AIStatus {
  available: boolean
  loading: boolean
  progress: number
  enableCloudAI: boolean
  error?: string
}

export default function EditPanel({ photo, onSave, onClose }: EditPanelProps) {
  const [date, setDate] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [newTag, setNewTag] = useState('')
  const [isDateLocked, setIsDateLocked] = useState(false)
  const [aiStatus, setAiStatus] = useState<AIStatus>({ available: false, loading: true, progress: 0, enableCloudAI: false })
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false)
  const [isGeneratingTags, setIsGeneratingTags] = useState(false)
  const [aiError, setAiError] = useState<{ type: 'description' | 'tags'; msg: string } | null>(null)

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
    if (photo) {
      setDate(formatDate(photo.exifDate || photo.date).replace(/\//g, '-'))
      setDescription(photo.description || '')
      setTags(photo.tags?.map((t) => t.name) || [])
    }
  }, [photo])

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
    if (!photo || isGeneratingDescription) return
    // 单次触发:点 AI 生成才临时开 云端 AI 开关,生成完立即关回默认关(用完即关)。
    if (!confirmCloudAIFirstTime()) return
    setIsGeneratingDescription(true)
    setAiError(null)
    let opened = false
    try {
      opened = await setCloudAIEnabled(true)
      const response = await fetch(photo.path)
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
    if (!photo || isGeneratingTags) return
    if (!confirmCloudAIFirstTime()) return
    setIsGeneratingTags(true)
    setAiError(null)
    let opened = false
    try {
      opened = await setCloudAIEnabled(true)
      const response = await fetch(photo.path)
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({ date, description, tags })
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

  if (!photo) return null

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">编辑照片信息</h3>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              拍摄日期
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isDateLocked}
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary disabled:bg-gray-100 dark:disabled:bg-gray-700 disabled:cursor-not-allowed bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
              <button
                type="button"
                onClick={() => setIsDateLocked(!isDateLocked)}
                className={`p-2 rounded-lg transition-colors ${
                  isDateLocked
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
                title={isDateLocked ? '解锁日期' : '锁定日期'}
              >
                {isDateLocked ? <Lock size={18} /> : <Unlock size={18} />}
              </button>
            </div>
            {isDateLocked && (
              <p className="text-xs text-primary mt-1">日期已锁定，如需修改请先解锁</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                照片描述
              </label>
              {getAIButton('description', handleAIGenerateDescription, isGeneratingDescription)}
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
              placeholder="添加照片描述..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                标签
              </label>
              {getAIButton('tags', handleAIGenerateTags, isGeneratingTags)}
            </div>
            {aiError?.type === 'tags' && (
              <p className="text-xs text-red-500 dark:text-red-400 mt-1 flex items-center gap-1">
                <AlertCircle size={12} />
                {aiError.msg}
              </p>
            )}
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
                placeholder="添加标签..."
                className="w-full px-2 py-1 text-sm border-none bg-transparent focus:outline-none text-gray-900 dark:text-gray-100"
              />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">按回车添加标签</p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
