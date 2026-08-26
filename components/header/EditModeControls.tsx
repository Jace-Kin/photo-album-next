'use client'

import { Save, Undo, Upload, LogOut } from 'lucide-react'

interface EditModeControlsProps {
  hasUnsavedChanges: boolean
  onSave: () => void
  onUndo: () => void
  onClose: () => void
  onUpload: () => void
}

export default function EditModeControls({
  hasUnsavedChanges,
  onSave,
  onUndo,
  onClose,
  onUpload,
}: EditModeControlsProps) {
  return (
    <div className="flex items-center gap-1.5">
      {hasUnsavedChanges && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50/90 px-2.5 py-1 text-xs font-medium text-amber-700 shadow-sm ring-1 ring-amber-200/50 mr-0.5 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
          <span className="hidden sm:inline">有未保存的修改</span>
        </div>
      )}

      <button
        onClick={onUpload}
        className="action-btn w-9 h-9 sm:w-10 sm:h-10 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 ring-1 ring-inset ring-gray-200 dark:ring-gray-700 hover:bg-primary-50 dark:hover:bg-gray-700 hover:text-primary-600 dark:hover:text-primary-300 hover:ring-primary/40 touch-manipulation"
        aria-label="上传照片" title="上传照片"
      >
        <Upload size={18} className="sm:w-5 sm:h-5" />
        <span className="hidden lg:inline">上传</span>
      </button>

      <button
        onClick={onUndo}
        className="action-btn w-9 h-9 sm:w-10 sm:h-10 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 ring-1 ring-inset ring-gray-200 dark:ring-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-gray-800 disabled:hover:text-gray-600 dark:disabled:hover:text-gray-300 disabled:hover:ring-gray-200 dark:disabled:hover:ring-gray-700 touch-manipulation"
        aria-label="撤销修改" title="撤销修改"
        disabled={!hasUnsavedChanges}
      >
        <Undo size={18} className="sm:w-5 sm:h-5" />
        <span className="hidden lg:inline">撤销</span>
      </button>

      <button
        onClick={onSave}
        disabled={!hasUnsavedChanges}
        className={`action-btn relative w-9 h-9 sm:w-10 sm:h-10 text-white ring-1 ring-inset ring-white/20 touch-manipulation transition-all ${
          hasUnsavedChanges
            ? 'bg-primary hover:bg-primary/90 shadow-lg shadow-primary/30 hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0'
            : 'bg-gray-300 dark:bg-gray-600 shadow-sm cursor-not-allowed'
        }`}
        title={hasUnsavedChanges ? '保存修改' : '没有需要保存的修改'}
      >
        <Save size={18} className="sm:w-5 sm:h-5" />
        {hasUnsavedChanges && (
          <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 ring-2 ring-white dark:ring-gray-700" />
        )}
      </button>

      <button
        onClick={onClose}
        className="action-btn w-9 h-9 sm:w-10 sm:h-10 bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 ring-1 ring-inset ring-gray-200 dark:ring-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200 hover:ring-gray-300 touch-manipulation"
        aria-label="退出编辑模式" title="退出编辑模式"
      >
        <LogOut size={18} className="sm:w-5 sm:h-5" />
      </button>
    </div>
  )
}
