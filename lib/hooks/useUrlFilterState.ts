'use client'

import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useCallback, useMemo, useEffect, useState } from 'react'

export type SortType = 'asc' | 'desc'

interface FilterState {
  tags: string[]
  dateStart: string | null
  dateEnd: string | null
  /** 仅看收藏 */
  favoritesOnly: boolean
}

interface UseUrlFilterStateReturn {
  sortType: SortType
  searchQuery: string
  filter: FilterState
  setSortType: (type: SortType) => void
  setSearchQuery: (query: string) => void
  setFilter: (filter: Partial<FilterState>) => void
  clearFilter: () => void
  clearAll: () => void
}

const DEBOUNCE_MS = 300

export function useUrlFilterState(): UseUrlFilterStateReturn {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')

  // Next 16.3 起 useSearchParams/usePathname 的类型含 null(静态渲染时无 URL 上下文),统一归一
  const params = searchParams ?? new URLSearchParams()
  const path = pathname ?? '/'

  const sortType = (params.get('sort') as SortType) || 'desc'
  const searchQuery = params.get('search') || ''
  const tagsParam = params.get('tags')
  const tags = useMemo(() => (tagsParam ? tagsParam.split(',').filter(Boolean) : []), [tagsParam])
  const dateStart = params.get('start')
  const dateEnd = params.get('end')
  const favoritesOnly = params.get('fav') === '1'

  const filter: FilterState = useMemo(() => ({
    tags,
    dateStart,
    dateEnd,
    favoritesOnly,
  }), [tags, dateStart, dateEnd, favoritesOnly])
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchQuery])
  
  const updateParams = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams?.toString())
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    })
    
    const newUrl = params.toString() ? `${path}?${params.toString()}` : path
    router.push(newUrl, { scroll: false })
  }, [searchParams, router, pathname])
  
  const setSortType = useCallback((type: SortType) => {
    updateParams({ sort: type })
  }, [updateParams])
  
  const setSearchQuery = useCallback((query: string) => {
    updateParams({ search: query || null })
  }, [updateParams])
  
  const setFilter = useCallback((newFilter: Partial<FilterState>) => {
    const updates: Record<string, string | null> = {}
    
    if ('tags' in newFilter) {
      updates.tags = newFilter.tags && newFilter.tags.length > 0 
        ? newFilter.tags.join(',') 
        : null
    }
    if ('dateStart' in newFilter) {
      updates.start = newFilter.dateStart || null
    }
    if ('dateEnd' in newFilter) {
      updates.end = newFilter.dateEnd || null
    }
    if ('favoritesOnly' in newFilter) {
      updates.fav = newFilter.favoritesOnly ? '1' : null
    }

    updateParams(updates)
  }, [updateParams])

  const clearFilter = useCallback(() => {
    updateParams({ tags: null, start: null, end: null, fav: null })
  }, [updateParams])
  
  const clearAll = useCallback(() => {
    router.push(path, { scroll: false })
  }, [router, path])
  
  return {
    sortType,
    searchQuery: debouncedSearchQuery,
    filter,
    setSortType,
    setSearchQuery,
    setFilter,
    clearFilter,
    clearAll,
  }
}

export function buildFilterUrl(
  pathname: string,
  options: {
    sort?: SortType
    search?: string
    tags?: string[]
    dateStart?: string | null
    dateEnd?: string | null
    favoritesOnly?: boolean
  }
): string {
  const params = new URLSearchParams()

  if (options.sort && options.sort !== 'desc') {
    params.set('sort', options.sort)
  }
  if (options.search) {
    params.set('search', options.search)
  }
  if (options.tags && options.tags.length > 0) {
    params.set('tags', options.tags.join(','))
  }
  if (options.dateStart) {
    params.set('start', options.dateStart)
  }
  if (options.dateEnd) {
    params.set('end', options.dateEnd)
  }
  if (options.favoritesOnly) {
    params.set('fav', '1')
  }
  
  const queryString = params.toString()
  return queryString ? `${pathname}?${queryString}` : pathname
}
