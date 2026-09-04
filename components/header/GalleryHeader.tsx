'use client'

const PHOTOS_LABEL = '\u5f20\u7167\u7247'

import { useState } from 'react'
import ActionButtons from './ActionButtons'
import EditModeControls from './EditModeControls'
import SearchBar from './SearchBar'
import type { Photo } from '@/types'
import type { SortType } from '@/lib/hooks/useUrlFilterState'

interface FilterState {
  tags: string[]
  dateStart: string | null
  dateEnd: string | null
  favoritesOnly?: boolean
}

interface GalleryHeaderProps {
  isAutoPlaying: boolean
  isEditMode: boolean
  onAutoPlayToggle: () => void
  onShareClick: () => void
  onMusicClick: () => void
  onReturnToWelcome: () => void
  photosCount: number
  onEditToggle: () => void
  photos: Photo[]
  hasUnsavedChanges: boolean
  onSave: () => void
  onUndo: () => void
  onUpload: () => void
  onExportClick: () => void
  isReadOnly?: boolean
  sortType: SortType
  onSortChange: (type: SortType) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  filter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
}

export default function GalleryHeader({
  isAutoPlaying,
  isEditMode,
  onAutoPlayToggle,
  onShareClick,
  onMusicClick,
  onReturnToWelcome,
  photosCount,
  onEditToggle,
  photos,
  hasUnsavedChanges,
  onSave,
  onUndo,
  onUpload,
  onExportClick,
  isReadOnly = false,
  sortType,
  onSortChange,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  onClearFilter,
}: GalleryHeaderProps) {
  const [showMobileSearch, setShowMobileSearch] = useState(false)

  const handleMobileSearch = () => {
    setShowMobileSearch(!showMobileSearch)
  }

  return (
    <header className="fixed top-0 left-0 right-0 h-header bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700 z-40">
      <div className="h-full container-main flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 md:gap-3 lg:gap-4 min-w-0">
          <h1
            className="font-bellamy-stevenson text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl text-gray-800 dark:text-gray-100 cursor-pointer hover:text-primary transition-colors truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            onClick={onReturnToWelcome}
            role="button"
            tabIndex={0}
            aria-label="返回首页"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onReturnToWelcome()
              }
            }}
          >
            {"Xixi's Growth Journey"}
          </h1>
          <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
            {photosCount}
            <span className="hidden sm:inline">{PHOTOS_LABEL}</span>
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-shrink-0">
          <div className="hidden xl:block">
            <SearchBar onSearch={onSearchChange} initialValue={searchQuery} />
          </div>

          {showMobileSearch && (
            <div className="xl:hidden absolute top-full left-0 right-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 p-2 z-50">
              <SearchBar onSearch={onSearchChange} autoFocus initialValue={searchQuery} />
            </div>
          )}

          {isEditMode && !isReadOnly ? (
            <EditModeControls
              hasUnsavedChanges={hasUnsavedChanges}
              onSave={onSave}
              onUndo={onUndo}
              onClose={onEditToggle}
              onUpload={onUpload}
            />
          ) : (
            <ActionButtons
              isAutoPlaying={isAutoPlaying}
              isEditMode={isEditMode}
              sortType={sortType}
              onAutoPlayToggle={onAutoPlayToggle}
              onShareClick={onShareClick}
              onMusicClick={onMusicClick}
              onSortChange={onSortChange}
              onEditToggle={onEditToggle}
              onExportClick={onExportClick}
              photos={photos}
              isReadOnly={isReadOnly}
              onMobileSearch={handleMobileSearch}
              filter={filter}
              onFilterChange={onFilterChange}
              onClearFilter={onClearFilter}
            />
          )}
        </div>
      </div>
    </header>
  )
}
