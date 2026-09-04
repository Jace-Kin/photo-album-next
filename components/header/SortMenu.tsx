'use client'

import { useState, useEffect } from 'react'
import { ArrowUpWideNarrow, ArrowDownNarrowWide } from 'lucide-react'
import type { SortType } from '@/lib/hooks/useUrlFilterState'

// 桌面端排序下拉菜单(从 ActionButtons 抽出的自包含组件):
// 触发按钮 + 遮罩关闭 + Esc 关闭 + 升/降序选项,当前项高亮。
interface SortMenuProps {
  sortType: SortType
  buttonClass: string
  onSortChange: (type: SortType) => void
}

export default function SortMenu({ sortType, buttonClass, onSortChange }: SortMenuProps) {
  const [open, setOpen] = useState(false)

  // Esc 关闭,与 FilterButton 行为一致
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={buttonClass}
        aria-label="排序"
        aria-expanded={open}
        title="排序"
      >
        {sortType === 'asc' ? (
          <ArrowUpWideNarrow size={18} className="sm:w-5 sm:h-5" />
        ) : (
          <ArrowDownNarrowWide size={18} className="sm:w-5 sm:h-5" />
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-20 min-w-[160px]"
            role="menu"
          >
            <button
              onClick={() => {
                onSortChange('asc')
                setOpen(false)
              }}
              role="menuitem"
              className={`w-full px-4 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${
                sortType === 'asc' ? 'text-primary bg-primary/5' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              <ArrowUpWideNarrow size={16} />
              升序排列
            </button>
            <button
              onClick={() => {
                onSortChange('desc')
                setOpen(false)
              }}
              role="menuitem"
              className={`w-full px-4 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${
                sortType === 'desc' ? 'text-primary bg-primary/5' : 'text-gray-700 dark:text-gray-200'
              }`}
            >
              <ArrowDownNarrowWide size={16} />
              降序
            </button>
          </div>
        </>
      )}
    </div>
  )
}
