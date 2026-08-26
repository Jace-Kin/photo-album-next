'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  Play,
  Pause,
  Music,
  ArrowUpWideNarrow,
  ArrowDownNarrowWide,
  Download,
  Edit3,
  Filter,
  Check,
  Search,
  Calendar,
  Tag,
} from 'lucide-react'

import type { Photo } from '@/types'
import type { SortType } from '@/lib/hooks/useUrlFilterState'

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
  isReadOnly?: boolean
  onMobileSearch?: () => void
  filter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
}

interface FilterButtonProps {
  filter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
  tagStats: { name: string; count: number }[]
  buttonClassName: string
}

// 标签默认只展示使用次数最多的前 N 个，其余折叠进"更多"，避免全量标签刷屏。
const TAG_PREVIEW_COUNT = 8

// 日期输入框需要的本地时区 yyyy-MM-dd 格式。
function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 筛选按钮 + 下拉面板：热门标签可勾选（带照片数）、日期预设与自定义区间、激活态角标、点击外部 / Esc 关闭。
function FilterButton({
  filter,
  onFilterChange,
  onClearFilter,
  tagStats,
  buttonClassName,
}: FilterButtonProps) {
  const [open, setOpen] = useState(false)
  const [showAllTags, setShowAllTags] = useState(false)
  const hasActiveFilter = filter.tags.length > 0 || !!filter.dateStart || !!filter.dateEnd

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // 面板定位：小屏向上、桌面端向下，避免遮挡。
  const panelPos = 'right-0 top-full mt-2'

  const toggleTag = (tag: string) => {
    const tags = filter.tags.includes(tag)
      ? filter.tags.filter((t) => t !== tag)
      : [...filter.tags, tag]
    onFilterChange({ tags })
  }

  const activeTagCount = filter.tags.length
  const dateText = [filter.dateStart, filter.dateEnd].filter(Boolean).join(' ~ ')

  // 折叠态只展示前 N 个热门标签；已选中的标签即使不在前 N 也始终保留，否则用户会找不到当前筛选条件。
  const visibleTags = useMemo(() => {
    if (showAllTags || tagStats.length <= TAG_PREVIEW_COUNT) return tagStats
    const rest = tagStats.slice(TAG_PREVIEW_COUNT).filter((t) => filter.tags.includes(t.name))
    return [...tagStats.slice(0, TAG_PREVIEW_COUNT), ...rest]
  }, [showAllTags, tagStats, filter.tags])

  const hiddenTagCount = Math.max(0, tagStats.length - TAG_PREVIEW_COUNT)

  // 快捷日期预设，基于当天动态计算。
  const datePresets = (() => {
    const now = new Date()
    const year = now.getFullYear()
    return [
      { label: '最近30天', start: toDateStr(new Date(year, now.getMonth(), now.getDate() - 29)), end: toDateStr(now) },
      { label: '本月', start: toDateStr(new Date(year, now.getMonth(), 1)), end: toDateStr(now) },
      { label: '今年', start: `${year}-01-01`, end: `${year}-12-31` },
      { label: '去年', start: `${year - 1}-01-01`, end: `${year - 1}-12-31` },
    ]
  })()

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${buttonClassName} ${hasActiveFilter ? 'text-primary bg-primary/10' : ''}`}
        aria-label="筛选" title="筛选"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Filter size={18} className="sm:w-5 sm:h-5" />
        {hasActiveFilter && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-primary ring-2 ring-white dark:ring-gray-900" />
        )}
      </button>

      {open && (
        <>
          {/* 点击外部关闭，与排序下拉保持一致的遮罩方案 */}
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className={`absolute ${panelPos} bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-3 z-20 w-64 max-w-[80vw] max-h-[80vh] overflow-y-auto`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-800 dark:text-gray-100">筛选</span>
                {hasActiveFilter ? (
                  <button
                    type="button"
                    onClick={onClearFilter}
                    className="text-xs text-primary hover:underline"
                  >
                    清除
                  </button>
                ) : null}
              </div>

              {hasActiveFilter && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {activeTagCount > 0 && `已选 ${activeTagCount} 个标签`}
                  {activeTagCount > 0 && dateText && ' · '}
                  {dateText && dateText}
                </p>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                    <Tag size={14} />
                    标签
                  </div>
                  {hiddenTagCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTags((v) => !v)}
                      className="text-xs text-primary hover:underline"
                    >
                      {showAllTags ? '收起' : `更多 ${hiddenTagCount} 个`}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {visibleTags.length > 0 ? (
                    visibleTags.map(({ name, count }) => {
                      const selected = filter.tags.includes(name)
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggleTag(name)}
                          className={
                            selected
                              ? 'px-2.5 py-1 rounded-full text-xs bg-primary text-white'
                              : 'px-2.5 py-1 rounded-full text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                          }
                        >
                          {name}
                          <span className={selected ? 'ml-1 text-white/70' : 'ml-1 text-gray-400 dark:text-gray-500'}>
                            {count}
                          </span>
                        </button>
                      )
                    })
                  ) : (
                    <p className="text-xs text-gray-400 dark:text-gray-500">暂无标签</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
                  <Calendar size={14} />
                  日期
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {datePresets.map((preset) => {
                    const active = filter.dateStart === preset.start && filter.dateEnd === preset.end
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onFilterChange({ dateStart: preset.start, dateEnd: preset.end })}
                        className={
                          active
                            ? 'px-2.5 py-1 rounded-full text-xs bg-primary text-white'
                            : 'px-2.5 py-1 rounded-full text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                        }
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">开始</label>
                    <input
                      type="date"
                      value={filter.dateStart ?? ''}
                      onChange={(e) =>
                        onFilterChange({ dateStart: e.target.value || null })
                      }
                      className="w-full px-2 py-1.5 border border-gray-200 dark:border-gray-600 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">结束</label>
                    <input
                      type="date"
                      value={filter.dateEnd ?? ''}
                      onChange={(e) =>
                        onFilterChange({ dateEnd: e.target.value || null })
                      }
                      className="w-full px-2 py-1.5 border border-gray-200 dark:border-gray-600 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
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
  isReadOnly = false,
  onMobileSearch,
  filter,
  onFilterChange,
  onClearFilter,
}: ActionButtonsProps) {
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [isDark, setIsDark] = useState(false)

  const isMobile = useIsMobile()
  const isTablet = useIsTablet()

  const buttonClass = 'w-10 h-10 sm:w-11 sm:h-11 action-btn dark:text-gray-300 dark:hover:text-white touch-manipulation'

  // 标签统计：按照片使用次数降序，供筛选面板优先展示热门标签。
  const tagStats = useMemo(() => {
    const counts = new Map<string, number>()
    photos.forEach((p) => {
      p.tags?.forEach((t) => counts.set(t.name, (counts.get(t.name) ?? 0) + 1))
    })
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'))
  }, [photos])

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

  // Mobile layout
  if (isMobile) {
    return (
      <div className="flex items-center gap-0.5 sm:gap-1">
        {onMobileSearch && (
          <button onClick={onMobileSearch} className={buttonClass} aria-label="搜索" title="搜索">
            <Search size={18} className="sm:w-5 sm:h-5" />
          </button>
        )}

        <FilterButton
          filter={filter}
          onFilterChange={onFilterChange}
          onClearFilter={onClearFilter}
          tagStats={tagStats}
          buttonClassName={buttonClass}
        />

        <button onClick={onMusicClick} className={buttonClass} aria-label="音乐" title="音乐">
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

  // Tablet layout:与 mobile 同款(搜索图标+筛选+音乐+MoreMenu);编辑/导出/自动播放/排序均收进 MoreMenu,
  // 避免原裸露 6 按钮在 640-1023 窄平宽下挤压标题、溢出 header。
  if (isTablet) {
    return (
      <div className="flex items-center gap-0.5 sm:gap-1">
        {onMobileSearch && (
          <button onClick={onMobileSearch} className={buttonClass} aria-label="搜索" title="搜索">
            <Search size={18} className="sm:w-5 sm:h-5" />
          </button>
        )}

        <FilterButton
          filter={filter}
          onFilterChange={onFilterChange}
          onClearFilter={onClearFilter}
          tagStats={tagStats}
          buttonClassName={buttonClass}
        />

        <button onClick={onMusicClick} className={buttonClass} aria-label="音乐" title="音乐">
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

  // Desktop layout
  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      {!isReadOnly && (
        <button
          onClick={onEditToggle}
          className={`${buttonClass} ${isEditMode ? 'text-primary bg-primary/10' : ''}`}
          title={isEditMode ? '退出编辑' : '进入编辑模式'}
        >
          {isEditMode ? <Check size={18} className="sm:w-5 sm:h-5" /> : <Edit3 size={18} className="sm:w-5 sm:h-5" />}
        </button>
      )}

      <FilterButton
        filter={filter}
        onFilterChange={onFilterChange}
        onClearFilter={onClearFilter}
        tagStats={tagStats}
        buttonClassName={buttonClass}
      />

      <div className="w-px h-5 sm:h-6 bg-gray-200 dark:bg-gray-600 mx-0.5 sm:mx-1" />

      <button
        onClick={onAutoPlayToggle}
        className={`${buttonClass} ${isAutoPlaying ? 'text-primary' : ''}`}
        title={isAutoPlaying ? '暂停自动播放' : '开始自动播放'}
      >
        {isAutoPlaying ? <Pause size={18} className="sm:w-5 sm:h-5" /> : <Play size={18} className="sm:w-5 sm:h-5" />}
      </button>

      <button onClick={onMusicClick} className={buttonClass} aria-label="音乐" title="音乐">
        <Music size={18} className="sm:w-5 sm:h-5" />
      </button>

      <div className="relative">
        <button
          onClick={() => setShowSortMenu(!showSortMenu)}
          className={buttonClass}
          aria-label="排序" title="排序"
        >
          {sortType === 'asc' ? (
            <ArrowUpWideNarrow size={18} className="sm:w-5 sm:h-5" />
          ) : (
            <ArrowDownNarrowWide size={18} className="sm:w-5 sm:h-5" />
          )}
        </button>

        {showSortMenu && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setShowSortMenu(false)} />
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
                <ArrowUpWideNarrow size={16} />
                升序排列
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
                <ArrowDownNarrowWide size={16} />
                降序
              </button>
            </div>
          </>
        )}
      </div>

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
        hideItems={['edit', 'export', 'autoplay', 'sort']}
      />
    </div>
  )
}
