'use client'

import { useState, useEffect } from 'react'
import { X, Check, RotateCcw } from 'lucide-react'

interface WelcomeTextEditorProps {
  isOpen: boolean
  onClose: () => void
  // 当前欢迎语(自定义值;为空表示使用默认 WELCOME_MESSAGE)
  currentMessage: string
  // 默认欢迎语,用于"恢复默认"与占位提示
  defaultMessage: string
  // 保存回调:传入新的欢迎语文本(空字符串=恢复默认)
  onSave: (message: string) => Promise<void>
}

export default function WelcomeTextEditor({
  isOpen,
  onClose,
  currentMessage,
  defaultMessage,
  onSave,
}: WelcomeTextEditorProps) {
  const [text, setText] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // 弹窗打开时同步当前欢迎语(优先自定义,否则显示默认内容供参考编辑)
  useEffect(() => {
    if (isOpen) {
      setText(currentMessage || defaultMessage)
    }
  }, [isOpen, currentMessage, defaultMessage])

  if (!isOpen) return null

  const isUsingDefault = !currentMessage
  const hasChanges = (text.trim()) !== (currentMessage || defaultMessage).trim()

  const handleSave = async () => {
    setIsSaving(true)
    try {
      // 空内容保存为空字符串 = 触发默认 WELCOME_MESSAGE 兜底
      await onSave(text.trim() === defaultMessage.trim() ? '' : text)
      onClose()
    } catch (e) {
      console.error('Failed to save welcome message:', e)
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetDefault = () => {
    setText(defaultMessage)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[85vh] flex flex-col overflow-hidden">
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            编辑欢迎语
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
            title="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 主体内容 */}
        <div className="flex-1 overflow-y-auto p-6">
          {isUsingDefault && (
            <p className="mb-3 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 rounded-lg px-3 py-2">
              当前使用默认欢迎语,可直接修改后保存;留空保存即恢复默认。
            </p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={defaultMessage}
            rows={10}
            className="w-full text-sm leading-relaxed rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y min-h-[240px] p-3 whitespace-pre-line"
          />
          <div className="mt-2 text-xs text-gray-400">{text.length} 字</div>
        </div>

        {/* 底部操作栏 */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700 shrink-0">
          <button
            onClick={handleResetDefault}
            className="px-3 py-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-xs font-medium flex items-center gap-1.5"
            title="恢复默认欢迎语"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-sm font-medium"
            >
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
              className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              {isSaving ? '保存中...' : '保存欢迎语'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
