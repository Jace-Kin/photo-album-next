'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { Search, X } from 'lucide-react'

interface SearchBarProps {
  onSearch: (query: string) => void
  autoFocus?: boolean
  initialValue?: string
}

export default function SearchBar({ onSearch, autoFocus = false, initialValue = '' }: SearchBarProps) {
  const [query, setQuery] = useState(initialValue)
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus()
    }
  }, [autoFocus])

  // props-to-state 同步 effect:父组件传新 initialValue 时重置输入框 query。
  // 不入 deps 的 query 是有意的(仅在外部值变化时同步,不在用户输入期间反复重置)。
  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (initialValue !== query) {
      setQuery(initialValue)
    }
  }, [initialValue])
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  const handleChange = useCallback(
    (value: string) => {
      setQuery(value)
      onSearch(value)
    },
    [onSearch]
  )

  const handleClear = useCallback(() => {
    setQuery('')
    onSearch('')
  }, [onSearch])

  return (
    <div
      className={`relative flex items-center transition-all duration-200 ${
        isFocused ? 'w-60' : 'w-48'
      }`}
    >
      <Search
        size={16}
        className="absolute left-3 text-gray-400 pointer-events-none"
      />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder="搜索照片..."
        className="w-full h-10 pl-9 pr-8 text-sm bg-gray-100 dark:bg-gray-700 rounded-full border-none outline-none focus:bg-white dark:focus:bg-gray-600 focus:ring-2 focus:ring-primary/30 transition-all text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      {query && (
        <button
          onClick={handleClear}
          className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
