'use client'

import { useState, useCallback } from 'react'
import { Search, X } from 'lucide-react'

interface SearchBarProps {
  onSearch: (keyword: string) => void
}

export function SearchBar({ onSearch }: SearchBarProps) {
  const [value, setValue] = useState('')

  const submit = useCallback(() => {
    if (value.trim()) onSearch(value.trim())
  }, [value, onSearch])

  return (
    <div className="flex items-center gap-2 px-4 h-14 shrink-0 border-b border-primary/15 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent dark:from-primary/20 dark:via-primary/10 dark:to-transparent backdrop-blur-md">
      <div className="relative flex-1 max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/70 pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="搜索歌曲、歌手…"
          className="w-full pl-9 pr-9 py-2 rounded-full text-sm bg-primary/10 dark:bg-primary/15 border border-primary/30 text-gray-800 dark:text-gray-100 placeholder:text-primary/50 shadow-inner focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30 focus:bg-primary/10 transition-all"
        />
        {value && (
          <button
            onClick={() => { setValue('') }}
            className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-6 h-6 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 transition-colors"
          >
            <X size={13} />
          </button>
        )}
      </div>
      <button
        onClick={submit}
        className="grid place-items-center w-8 h-8 rounded-full text-white shadow-md shadow-primary/40 transition-transform hover:scale-105 active:scale-95 shrink-0"
        style={{ background: 'linear-gradient(135deg,#f5b8b7,#e89998,#c25b5a)' }}
        title="搜索"
      >
        <Search size={15} />
      </button>
    </div>
  )
}
