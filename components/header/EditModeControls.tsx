'use client'

import { Save, Undo, X, Upload, AlertCircle } from 'lucide-react'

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
    <div className="flex items-center gap-1">
      {hasUnsavedChanges && (
        <div className="flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-600 rounded-lg text-xs mr-1">
          <AlertCircle size={14} />
          <span className="hidden sm:inline">有未保存的修改</span>
        </div>
      )}

      <button
        onClick={onUpload}
        className="w-9 h-9 sm:w-10 sm:h-10 action-btn bg-gray-100 hover:bg-gray-200 text-gray-700 touch-manipulation"
        title="上传照片"
      >
        <Upload size={18} className="sm:w-5 sm:h-5" />
      </button>

      <button
        onClick={onUndo}
        className="w-9 h-9 sm:w-10 sm:h-10 action-btn bg-gray-100 hover:bg-gray-200 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
        title="撤销修改"
        disabled={!hasUnsavedChanges}
      >
        <Undo size={18} className="sm:w-5 sm:h-5" />
      </button>

      <button
        onClick={onSave}
        className="w-9 h-9 sm:w-10 sm:h-10 action-btn bg-primary hover:bg-primary/90 text-white touch-manipulation"
        title="保存修改"
      >
        <Save size={18} className="sm:w-5 sm:h-5" />
      </button>

      <button
        onClick={onClose}
        className="w-9 h-9 sm:w-10 sm:h-10 action-btn bg-red-500 hover:bg-red-600 text-white touch-manipulation"
        title="退出编辑模式"
      >
        <X size={18} className="sm:w-5 sm:h-5" />
      </button>
    </div>
  )
}
