'use client'

import { useState, useRef, useEffect } from 'react'
import {
  MoreVertical,
  Play,
  Pause,
  ArrowUpAz,
  ArrowLeftRight,
  ArrowDownZa,
  Share2,
  Download,
  Edit3,
  Check,
  Sun,
  Moon,
} from 'lucide-react'
import type { SortType } from '@/types'

interface MoreMenuProps {
  isAutoPlaying: boolean
  isEditMode: boolean
  sortType: SortType
  isDark: boolean
  onAutoPlayToggle: () => void
  onShareClick: () => void
  onSortChange: (type: SortType) => void
  onEditToggle: () => void
  onExportClick: () => void
  onThemeToggle: () => void
  isReadOnly?: boolean
}

export default function MoreMenu({
  isAutoPlaying,
  isEditMode,
  sortType,
  isDark,
  onAutoPlayToggle,
  onShareClick,
  onSortChange,
  onEditToggle,
  onExportClick,
  onThemeToggle,
  isReadOnly = false,
}: MoreMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleItemClick = (action: () => void) => {
    action()
    setIsOpen(false)
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-9 h-9 sm:w-10 sm:h-10 action-btn dark:text-gray-300 dark:hover:text-white touch-manipulation ${
          isOpen ? 'text-primary bg-primary/10' : ''
        }`}
        title="更多"
      >
        <MoreVertical size={18} className="sm:w-5 sm:h-5" />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 z-50 min-w-[180px] overflow-hidden">
          <div className="py-1">
            {!isReadOnly && (
              <button
                onClick={() => handleItemClick(onEditToggle)}
                className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
                  isEditMode ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
                }`}
              >
                {isEditMode ? <Check size={18} /> : <Edit3 size={18} />}
                {isEditMode ? '退出编辑模式' : '进入编辑模式'}
              </button>
            )}

            {!isReadOnly && (
              <button
                onClick={() => handleItemClick(onExportClick)}
                className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
              >
                <Download size={18} />
                导出              </button>
            )}

            <button
              onClick={() => handleItemClick(onAutoPlayToggle)}
              className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
                isAutoPlaying ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              {isAutoPlaying ? <Pause size={18} /> : <Play size={18} />}
              {isAutoPlaying ? '停止自动播放' : '开始自动播放'}
            </button>

            <div className="border-t border-gray-100 dark:border-gray-700 my-1" />

            <button
              onClick={() => handleItemClick(() => onSortChange('asc'))}
              className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
                sortType === 'asc' ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              <ArrowUpAz size={18} />
              升序排列
            </button>

            <button
              onClick={() => handleItemClick(() => onSortChange('desc'))}
              className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
                sortType === 'desc' ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              <ArrowDownZa size={18} />
              降序排列
            </button>

            <button
              onClick={() => handleItemClick(() => onSortChange('custom'))}
              className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
                sortType === 'custom' ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              <ArrowLeftRight size={18} />
              自定义排序
            </button>

            <div className="border-t border-gray-100 dark:border-gray-700 my-1" />

            <button
              onClick={() => handleItemClick(onShareClick)}
              className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
            >
              <Share2 size={18} />
                分享              </button>

            <button
              onClick={() => handleItemClick(onThemeToggle)}
              className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
                {isDark ? '浅色主题' : '深色主题'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

