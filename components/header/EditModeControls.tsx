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
          <span className="hidden sm:inline">月夋湭保存鐨勪慨鏀</span>
        </div>
      )}

      <button
        onClick={onUpload}
        className="w-10 h-10 action-btn bg-gray-100 hover:bg-gray-200 text-gray-700"
        title="上传鐓х墖"
      >
        <Upload size={20} />
      </button>

      <button
        onClick={onUndo}
        className="w-10 h-10 action-btn bg-gray-100 hover:bg-gray-200 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
        title="鎾ら攢淇敼"
        disabled={!hasUnsavedChanges}
      >
        <Undo size={20} />
      </button>

      <button
        onClick={onSave}
        className="w-10 h-10 action-btn bg-primary hover:bg-primary/90 text-white"
        title="保存淇敼"
      >
        <Save size={20} />
      </button>

      <button
        onClick={onClose}
        className="w-10 h-10 action-btn bg-red-500 hover:bg-red-600 text-white"
        title="退出编辑模式"
      >
        <X size={20} />
      </button>
    </div>
  )
}
