'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import {
  Play,
  Pause,
  Music,
  ArrowUpAz,
  ArrowDownZa,
  Share2,
  Download,
  Edit3,
  Filter,
  Check,
  Search,
  X,
  Calendar,
  Tag,
} from 'lucide-react'
import type { Photo } from '@/types'
import type { SortType } from '@/lib/hooks/useUrlFilterState'
import ThemeToggle from './ThemeToggle'
import MoreMenu from './MoreMenu'
import { useIsMobile, useIsTablet } from '@/lib/hooks'

interface FilterState {
  tags: string[]
  dateStart: string | null
  dateEnd: string | null
}

interface ActionButtonsProps {
  isAutoPlaying: boolean
  isEditMode: boolean
  sortType: SortType
  onAutoPlayToggle: () => void
  onShareClick: () => void
  onMusicClick: () => void
  onSortChange: (type: SortType) => void
  onEditToggle: () => void
  onExportClick: () => void
  photos: Photo[]
  onFilter: (filteredPhotos: Photo[]) => void
  isReadOnly?: boolean
  onMobileSearch?: () => void
  filter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
}

export default function ActionButtons({
  isAutoPlaying,
  isEditMode,
  sortType,
  onAutoPlayToggle,
  onShareClick,
  onMusicClick,
  onSortChange,
  onEditToggle,
  onExportClick,
  photos,
  onFilter,
  isReadOnly = false,
  onMobileSearch,
  filter,
  onFilterChange,
  onClearFilter,
}: ActionButtonsProps) {
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [showFilterDropdown, setShowFilterDropdown] = useState(false)
  const [isDark, setIsDark] = useState(false)

  const isMobile = useIsMobile()
  const isTablet = useIsTablet()

  const buttonClass = 'w-9 h-9 sm:w-10 sm:h-10 action-btn dark:text-gray-300 dark:hover:text-white touch-manipulation'

  useEffect(() => {
    const checkDark = () => {
      setIsDark(document.documentElement.classList.contains('dark'))
    }
    checkDark()
    
    const observer = new MutationObserver(checkDark)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    
    return () => observer.disconnect()
  }, [])

  const handleThemeToggle = () => {
    document.documentElement.classList.toggle('dark')
    const newTheme = document.documentElement.classList.contains('dark')
    localStorage.setItem('theme', newTheme ? 'dark' : 'light')
    setIsDark(newTheme)
  }

  if (isMobile) {
    return (
      <div className="flex items-center gap-0.5 sm:gap-1">
        {onMobileSearch && (
          <button
            onClick={onMobileSearch}
            className={buttonClass}
            title="搜索"
          >
            <Search size={18} className="sm:w-5 sm:h-5" />
          </button>
        )}

        <div className="relative">
          <button
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            className={`${buttonClass} ${showFilterDropdown ? 'text-primary bg-primary/10' : ''}`}
            title="筛选"
          >
          </button>

          {showFilterDropdown && (
            <FilterDropdown
              photos={photos}
              onFilter={onFilter}
              onClose={() => setShowFilterDropdown(false)}
              filter={filter}
              onFilterChange={onFilterChange}
              onClearFilter={onClearFilter}
            />
          )}
        </div>

        <button
          onClick={onMusicClick}
          className={buttonClass}
          title="音乐播放器"
        >
          <Music size={18} className="sm:w-5 sm:h-5" />
        </button>

        <div className="w-px h-5 sm:h-6 bg-gray-200 dark:bg-gray-600 mx-0.5 sm:mx-1" />

        <MoreMenu
          isAutoPlaying={isAutoPlaying}
          isEditMode={isEditMode}
          sortType={sortType}
          isDark={isDark}
          onAutoPlayToggle={onAutoPlayToggle}
          onShareClick={onShareClick}
          onSortChange={onSortChange}
          onEditToggle={onEditToggle}
          onExportClick={onExportClick}
          onThemeToggle={handleThemeToggle}
          isReadOnly={isReadOnly}
        />
      </div>
    )
  }

  if (isTablet) {
    return (
      <div className="flex items-center gap-0.5 sm:gap-1">
        {!isReadOnly && (
          <button
            onClick={onEditToggle}
            className={`${buttonClass} ${isEditMode ? 'text-primary bg-primary/10' : ''}`}
            title={isEditMode ? '退出编辑' : '编辑模式'}
          >
            {isEditMode ? <Check size={18} className="sm:w-5 sm:h-5" /> : <Edit3 size={18} className="sm:w-5 sm:h-5" />}
          </button>
        )}

        <div className="relative">
          <button
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            className={`${buttonClass} ${showFilterDropdown ? 'text-primary bg-primary/10' : ''}`}
            title="筛选?
          >
            <Filter size={18} className="sm:w-5 sm:h-5" />
          </button>

          {showFilterDropdown && (
            <FilterDropdown
              photos={photos}
              onFilter={onFilter}
              onClose={() => setShowFilterDropdown(false)}
              filter={filter}
              onFilterChange={onFilterChange}
              onClearFilter={onClearFilter}
            />
          )}
        </div>

        <button
          onClick={onMusicClick}
          className={buttonClass}
          title="音乐播放器
        >
          <Music size={18} className="sm:w-5 sm:h-5" />
        </button>

        <button
          onClick={onAutoPlayToggle}
          className={`${buttonClass} ${isAutoPlaying ? 'text-primary' : ''}`}
          title={isAutoPlaying ? '鍋滄自动播放' : '自动播放'}
        >
          {isAutoPlaying ? <Pause size={18} className="sm:w-5 sm:h-5" /> : <Play size={18} className="sm:w-5 sm:h-5" />}
        </button>

        <div className="w-px h-5 sm:h-6 bg-gray-200 dark:bg-gray-600 mx-0.5 sm:mx-1" />

        <MoreMenu
          isAutoPlaying={isAutoPlaying}
          isEditMode={isEditMode}
          sortType={sortType}
          isDark={isDark}
          onAutoPlayToggle={onAutoPlayToggle}
          onShareClick={onShareClick}
          onSortChange={onSortChange}
          onEditToggle={onEditToggle}
          onExportClick={onExportClick}
          onThemeToggle={handleThemeToggle}
          isReadOnly={isReadOnly}
        />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      {!isReadOnly && (
        <button
          onClick={onEditToggle}
          className={`${buttonClass} ${isEditMode ? 'text-primary bg-primary/10' : ''}`}
          title={isEditMode ? '退出编辑' : '编辑模式'}
        >
          {isEditMode ? <Check size={18} className="sm:w-5 sm:h-5" /> : <Edit3 size={18} className="sm:w-5 sm:h-5" />}
        </button>
      )}

      <div className="relative">
        <button
          onClick={() => setShowFilterDropdown(!showFilterDropdown)}
          className={`${buttonClass} ${showFilterDropdown ? 'text-primary bg-primary/10' : ''}`}
          title="筛选?
        >
          <Filter size={18} className="sm:w-5 sm:h-5" />
        </button>

        {showFilterDropdown && (
          <FilterDropdown
            photos={photos}
            onFilter={onFilter}
            onClose={() => setShowFilterDropdown(false)}
            filter={filter}
            onFilterChange={onFilterChange}
            onClearFilter={onClearFilter}
          />
        )}
      </div>

      {!isReadOnly && (
        <button
          onClick={onExportClick}
          className={buttonClass}
          title="导出"
        >
          <Download size={18} className="sm:w-5 sm:h-5" />
        </button>
      )}

      <div className="w-px h-5 sm:h-6 bg-gray-200 dark:bg-gray-600 mx-0.5 sm:mx-1" />

      <button
        onClick={onAutoPlayToggle}
        className={`${buttonClass} ${isAutoPlaying ? 'text-primary' : ''}`}
        title={isAutoPlaying ? '鍋滄自动播放' : '自动播放'}
      >
        {isAutoPlaying ? <Pause size={18} className="sm:w-5 sm:h-5" /> : <Play size={18} className="sm:w-5 sm:h-5" />}
      </button>

      <button
        onClick={onMusicClick}
        className={buttonClass}
        title="音乐播放器
      >
        <Music size={18} className="sm:w-5 sm:h-5" />
      </button>

      <div className="relative">
        <button
          onClick={() => setShowSortMenu(!showSortMenu)}
          className={`${buttonClass} ${sortType ? 'text-primary' : ''}`}
          title="排序"
        >
          {sortType === 'asc' ? <ArrowUpAz size={18} className="sm:w-5 sm:h-5" /> : <ArrowDownZa size={18} className="sm:w-5 sm:h-5" />}
        </button>

        {showSortMenu && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowSortMenu(false)}
            />
            <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-20 min-w-[160px]">
              <button
                onClick={() => {
                  onSortChange('asc')
                  setShowSortMenu(false)
                }}
                className={`w-full px-4 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${
                  sortType === 'asc' ? 'text-primary bg-primary/5' : 'text-gray-700 dark:text-gray-200'
                }`}
              >
                <ArrowUpAz size={16} />
                时间正序
              </button>
              <button
                onClick={() => {
                  onSortChange('desc')
                  setShowSortMenu(false)
                }}
                className={`w-full px-4 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${
                  sortType === 'desc' ? 'text-primary bg-primary/5' : 'text-gray-700 dark:text-gray-200'
                }`}
              >
                <ArrowDownZa size={16} />
                时间倒序
              </button>
            </div>
          </>
        )}
      </div>

      <button
        onClick={onShareClick}
        className={buttonClass}
        title="分享"
      >
        <Share2 size={20} />
      </button>

      <div className="w-px h-6 bg-gray-200 mx-1 dark:bg-gray-600" />

      <ThemeToggle />
    </div>
  )
}

interface FilterDropdownProps {
  photos: Photo[]
  onFilter: (filteredPhotos: Photo[]) => void
  onClose: () => void
  filter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
}

interface DatePreset {
  label: string
  getValue: () => { start: string; end: string }
}

const datePresets: DatePreset[] = [
  {
    label: '今天',
    getValue: () => {
      const today = new Date()
      const dateStr = today.toISOString().split('T')[0]
      return { start: dateStr, end: dateStr }
    }
  },
  {
    label: '月€杩澶?,'
    getValue: () => {
      const end = new Date()
      const start = new Date()
      start.setDate(start.getDate() - 6)
      return {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      }
    }
  },
  {
    label: '月€杩0澶,'
    getValue: () => {
      const end = new Date()
      const start = new Date()
      start.setDate(start.getDate() - 29)
      return {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      }
    }
  },
  {
    label: '本月',
    getValue: () => {
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      return {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      }
    }
  },
  {
    label: '今年',
    getValue: () => {
      const now = new Date()
      const start = new Date(now.getFullYear(), 0, 1)
      const end = new Date(now.getFullYear(), 11, 31)
      return {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      }
    }
  }
]

function FilterDropdown({ photos, onFilter, onClose, filter, onFilterChange, onClearFilter }: FilterDropdownProps) {
  const [localTags, setLocalTags] = useState<string[]>(filter.tags)
  const [dateStart, setDateStart] = useState(filter.dateStart || '')
  const [dateEnd, setDateEnd] = useState(filter.dateEnd || '')
  const [tagSearch, setTagSearch] = useState('')
  const [showTagDropdown, setShowTagDropdown] = useState(false)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const tagInputRef = useRef<HTMLInputElement>(null)

  const allTags = useMemo(() => {
    return [...new Set(photos.flatMap(p => p.tags?.map(t => t.name) || []))]
  }, [photos])

  const filteredTags = useMemo(() => {
    if (!tagSearch) return allTags
    return allTags.filter(tag => 
      tag.toLowerCase().includes(tagSearch.toLowerCase())
    )
  }, [allTags, tagSearch])

  useEffect(() => {
    let filtered = photos

    if (localTags.length > 0) {
      filtered = filtered.filter(p => 
        p.tags?.some(t => localTags.includes(t.name))
      )
    }

    if (dateStart) {
      filtered = filtered.filter(p => {
        const photoDate = new Date(p.exifDate || p.date)
        return photoDate >= new Date(dateStart)
      })
    }

    if (dateEnd) {
      filtered = filtered.filter(p => {
        const photoDate = new Date(p.exifDate || p.date)
        const endDate = new Date(dateEnd)
        endDate.setHours(23, 59, 59, 999)
        return photoDate <= endDate
      })
    }

    onFilter(filtered)
    onFilterChange({
      tags: localTags,
      dateStart: dateStart || null,
      dateEnd: dateEnd || null,
    })
  }, [localTags, dateStart, dateEnd, photos, onFilter, onFilterChange])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  const handleClear = () => {
    setLocalTags([])
    setDateStart('')
    setDateEnd('')
    setTagSearch('')
    setActivePreset(null)
    onClearFilter()
  }

  const handleDatePreset = (preset: DatePreset) => {
    const { start, end } = preset.getValue()
    setDateStart(start)
    setDateEnd(end)
    setActivePreset(preset.label)
  }

  const toggleTag = (tag: string) => {
    setLocalTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    )
  }

  const removeTag = (tag: string) => {
    setLocalTags(prev => prev.filter(t => t !== tag))
  }

  const hasActiveFilter = localTags.length > 0 || dateStart || dateEnd

  return (
    <div 
      ref={dropdownRef}
      className="absolute top-full right-0 mt-2 w-80 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 z-50 overflow-hidden"
    >
      <div className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-700/50">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">筛选夌収鐗</h3>
        <button
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          <X size={14} className="text-gray-500 dark:text-gray-400" />
        </button>
      </div>

      <div className="p-3 space-y-4 max-h-[70vh] overflow-y-auto">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 mb-2">
            <Calendar size={14} />
            时间范围
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {datePresets.map(preset => (
              <button
                key={preset.label}
                onClick={() => handleDatePreset(preset)}
                className={`px-2 py-1 text-xs rounded-md transition-all ${
                  activePreset === preset.label
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="text-[10px] text-gray-400 dark:text-gray-500 mb-0.5 block">寮€濮</label>
              <input
                type="date"
                value={dateStart}
                onChange={(e) => {
                  setDateStart(e.target.value)
                  setActivePreset(null)
                }}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
            <div className="flex-1">
              <label className="text-[10px] text-gray-400 dark:text-gray-500 mb-0.5 block">缁撴潫</label>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => {
                  setDateEnd(e.target.value)
                  setActivePreset(null)
                }}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 mb-2">
            <Tag size={14} />
            标签
          </label>
          
          <div className="relative">
            <div 
              className={`min-h-[36px] px-2 py-1 border rounded-lg bg-white dark:bg-gray-700 cursor-text ${
                showTagDropdown ? 'ring-1 ring-primary/50 border-primary/30' : 'border-gray-200 dark:border-gray-600'
              }`}
              onClick={() => {
                setShowTagDropdown(true)
                tagInputRef.current?.focus()
              }}
            >
              <div className="flex flex-wrap gap-1 items-center">
                {localTags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-primary/10 text-primary text-xs rounded"
                  >
                    {tag}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        removeTag(tag)
                      }}
                      className="hover:bg-primary/20 rounded-sm"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
                <input
                  ref={tagInputRef}
                  type="text"
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  onFocus={() => setShowTagDropdown(true)}
                  placeholder={localTags.length === 0 ? '搜索鎴栭€夋嫨标签...' : ''}
                  className="flex-1 min-w-[80px] text-xs outline-none bg-transparent text-gray-700 dark:text-gray-200 placeholder:text-gray-400"
                />
              </div>
            </div>

            {showTagDropdown && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                {filteredTags.length > 0 ? (
                  filteredTags.map(tag => (
                    <button
                      key={tag}
                      onClick={() => toggleTag(tag)}
                      className={`w-full px-3 py-2 text-xs text-left hover:bg-gray-50 dark:hover:bg-gray-600 flex items-center justify-between ${
                        localTags.includes(tag) ? 'bg-primary/5 text-primary' : 'text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      <span>{tag}</span>
                      {localTags.includes(tag) && (
                        <Check size={12} className="text-primary" />
                      )}
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2 text-xs text-gray-400 dark:text-gray-500 text-center">
                    {allTags.length === 0 ? '暂无标签' : '无匹配标签}'
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {hasActiveFilter && (
        <div className="p-3 border-t border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-700/50">
          <button
            onClick={handleClear}
            className="w-full py-2 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors"
          >
            娓呴櫎筛选?          </button>
        </div>
      )}
    </div>
  )
}
