'use client'

import { useState, useRef, useEffect, Fragment } from 'react'
import {
  MoreVertical,
  Play,
  Pause,
  ArrowUpWideNarrow,
  ArrowDownNarrowWide,
  Share2,
  Download,
  Edit3,
  Check,
  Sun,
  Moon,
} from 'lucide-react'
import type { SortType } from '@/types'

// 可被显式隐藏的菜单项:适合在已内联展开的功能键传入桌面布局,避免三点菜单里重复出现
export type MoreMenuItem = 'edit' | 'export' | 'autoplay' | 'sort'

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
  // 传入已作为内联按钮展开的功能键,菜单内不再重复列出这些项
  hideItems?: MoreMenuItem[]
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
  hideItems = [],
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

  const hidden = new Set(hideItems)

  // 构造可见分组:相邻可见组之间渲染一条分隔线,避免隐藏项遗留悬空分隔线
  type Group = { key: string; el: React.ReactNode }
  const groups: Group[] = []

  if (!isReadOnly && !hidden.has('edit')) {
    groups.push({
      key: 'edit',
      el: (
        <button
          onClick={() => handleItemClick(onEditToggle)}
          className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
            isEditMode ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
          }`}
        >
          {isEditMode ? <Check size={18} /> : <Edit3 size={18} />}
          {isEditMode ? '退出编辑模式' : '进入编辑模式'}
        </button>
      ),
    })
  }

  if (!isReadOnly && !hidden.has('export')) {
    groups.push({
      key: 'export',
      el: (
        <button
          onClick={() => handleItemClick(onExportClick)}
          className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
        >
          <Download size={18} />
          导出
        </button>
      ),
    })
  }

  if (!hidden.has('autoplay')) {
    groups.push({
      key: 'autoplay',
      el: (
        <button
          onClick={() => handleItemClick(onAutoPlayToggle)}
          className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
            isAutoPlaying ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
          }`}
        >
          {isAutoPlaying ? <Pause size={18} /> : <Play size={18} />}
          {isAutoPlaying ? '停止自动播放' : '开始自动播放'}
        </button>
      ),
    })
  }

  if (!hidden.has('sort')) {
    groups.push({
      key: 'sort',
      el: (
        <Fragment>
          <button
            onClick={() => handleItemClick(() => onSortChange('asc'))}
            className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
              sortType === 'asc' ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
            }`}
          >
            <ArrowUpWideNarrow size={18} />
            升序排列
          </button>
          <button
            onClick={() => handleItemClick(() => onSortChange('desc'))}
            className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 ${
              sortType === 'desc' ? 'text-primary bg-primary/5 dark:bg-primary/10' : 'text-gray-700 dark:text-gray-200'
            }`}
          >
            <ArrowDownNarrowWide size={18} />
            降序排列
          </button>
        </Fragment>
      ),
    })
  }

  groups.push({
    key: 'share',
    el: (
      <button
        onClick={() => handleItemClick(onShareClick)}
        className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
      >
        <Share2 size={18} />
        分享
      </button>
    ),
  })

  groups.push({
    key: 'theme',
    el: (
      <button
        onClick={() => handleItemClick(onThemeToggle)}
        className="w-full px-4 py-2.5 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-3 text-gray-700 dark:text-gray-200"
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
        {isDark ? '浅色主题' : '深色主题'}
      </button>
    ),
  })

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
        <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 z-50 min-w-[180px] max-h-[70vh] overflow-y-auto">
          <div className="py-1">
            {groups.map((g, i) => (
              <Fragment key={g.key}>
                {i > 0 && <div className="border-t border-gray-100 dark:border-gray-700 my-1" />}
                {g.el}
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}