'use client'

import { useState, useEffect, useMemo } from 'react'
import { X, Calendar, Tag } from 'lucide-react'
import type { Photo } from '@/types'

interface FilterState {
  tags: string[]
  dateStart: string | null
  dateEnd: string | null
}

interface FilterPanelProps {
  photos: Photo[]
  onClose: () => void
  onFilter: (filteredPhotos: Photo[]) => void
  initialFilter: FilterState
  onFilterChange: (filter: Partial<FilterState>) => void
  onClearFilter: () => void
}

export default function FilterPanel({ 
  photos, 
  onClose, 
  onFilter, 
  initialFilter,
  onFilterChange,
  onClearFilter 
}: FilterPanelProps) {
  const [localTags, setLocalTags] = useState<string[]>(initialFilter.tags)
  const [dateStart, setDateStart] = useState(initialFilter.dateStart || '')
  const [dateEnd, setDateEnd] = useState(initialFilter.dateEnd || '')

  const allTags = useMemo(() => {
    return [...new Set(photos.flatMap(p => p.tags?.map(t => t.name) || []))]
  }, [photos])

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
  }, [localTags, dateStart, dateEnd, photos, onFilter])

  const handleApply = () => {
    onFilterChange({
      tags: localTags,
      dateStart: dateStart || null,
      dateEnd: dateEnd || null,
    })
    onClose()
  }

  const handleClear = () => {
    setLocalTags([])
    setDateStart('')
    setDateEnd('')
    onClearFilter()
  }

  const toggleTag = (tag: string) => {
    setLocalTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-800 dark:text-gray-100">筛选夌収鐗</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X size={20} className="text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="p-4 space-y-6">
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              <Tag size={16} />
              按标签筛选            </label>
            <div className="flex flex-wrap gap-2">
              {allTags.length > 0 ? (
                allTags.map(tag => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                      localTags.includes(tag)
                        ? 'bg-primary text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    {tag}
                  </button>
                ))
              ) : (
                <p className="text-sm text-gray-400 dark:text-gray-500">暂无标签</p>
              )}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              <Calendar size={16} />
              按日期筛选            </label>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">寮€濮嬫棩月</label>
                <input
                  type="date"
                  value={dateStart}
                  onChange={(e) => setDateStart(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">缁撴潫日ユ湡</label>
                <input
                  type="date"
                  value={dateEnd}
                  onChange={(e) => setDateEnd(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3 p-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
          <button
            onClick={handleClear}
            className="flex-1 py-2.5 px-4 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            娓呴櫎筛选?          </button>
          <button
            onClick={handleApply}
            className="flex-1 py-2.5 px-4 rounded-lg text-sm font-medium bg-primary text-white hover:bg-primary/90 transition-colors"
          >
            搴旂敤筛选?          </button>
        </div>
      </div>
    </div>
  )
}
