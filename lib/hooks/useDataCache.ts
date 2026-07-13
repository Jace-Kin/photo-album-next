'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

interface CacheEntry<T> {
  data: T
  timestamp: number
  isValidating: boolean
  error: Error | null
}

interface UseDataCacheOptions<T> {
  initialData?: T
  revalidateOnFocus?: boolean
  revalidateOnReconnect?: boolean
  dedupingInterval?: number
  onSuccess?: (data: T) => void
  onError?: (error: Error) => void
}

interface UseDataCacheReturn<T> {
  data: T | undefined
  error: Error | null
  isValidating: boolean
  mutate: (newData: T, shouldRevalidate?: boolean) => void
  revalidate: () => Promise<void>
}

const globalCache = new Map<string, CacheEntry<unknown>>()

export function useDataCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseDataCacheOptions<T> = {}
): UseDataCacheReturn<T> {
  const {
    initialData,
    revalidateOnFocus = true,
    revalidateOnReconnect = true,
    dedupingInterval = 2000,
    onSuccess,
    onError,
  } = options

  const [data, setData] = useState<T | undefined>(initialData)
  const [error, setError] = useState<Error | null>(null)
  const [isValidating, setIsValidating] = useState(false)
  const lastFetchTime = useRef<number>(0)

  const revalidate = useCallback(async () => {
    const now = Date.now()
    if (now - lastFetchTime.current < dedupingInterval) {
      return
    }
    lastFetchTime.current = now

    setIsValidating(true)
    setError(null)

    try {
      const result = await fetcher()
      setData(result)
      globalCache.set(key, {
        data: result,
        timestamp: now,
        isValidating: false,
        error: null,
      })
      onSuccess?.(result)
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      globalCache.set(key, {
        data: data as T,
        timestamp: now,
        isValidating: false,
        error,
      })
      onError?.(error)
    } finally {
      setIsValidating(false)
    }
  }, [key, fetcher, dedupingInterval, data, onSuccess, onError])

  const mutate = useCallback((newData: T, shouldRevalidate = false) => {
    setData(newData)
    globalCache.set(key, {
      data: newData,
      timestamp: Date.now(),
      isValidating: false,
      error: null,
    })
    if (shouldRevalidate) {
      revalidate()
    }
  }, [key, revalidate])

  useEffect(() => {
    const cached = globalCache.get(key) as CacheEntry<T> | undefined
    if (cached?.data && !cached.error) {
      setData(cached.data)
      if (Date.now() - cached.timestamp > dedupingInterval) {
        revalidate()
      }
    } else {
      revalidate()
    }
  }, [key, revalidate, dedupingInterval])

  useEffect(() => {
    if (!revalidateOnFocus) return

    const handleFocus = () => {
      const cached = globalCache.get(key)
      if (cached && Date.now() - cached.timestamp > dedupingInterval) {
        revalidate()
      }
    }

    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [key, revalidate, revalidateOnFocus, dedupingInterval])

  useEffect(() => {
    if (!revalidateOnReconnect) return

    const handleOnline = () => {
      revalidate()
    }

    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [revalidate, revalidateOnReconnect])

  return {
    data,
    error,
    isValidating,
    mutate,
    revalidate,
  }
}

export function useOptimisticUpdate<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseDataCacheOptions<T> = {}
): UseDataCacheReturn<T> & {
  optimisticUpdate: <R>(updateFn: (current: T | undefined) => T, action: () => Promise<R>) => Promise<R>
} {
  const cache = useDataCache(key, fetcher, options)

  const optimisticUpdate = useCallback(async <R,>(
    updateFn: (current: T | undefined) => T,
    action: () => Promise<R>
  ): Promise<R> => {
    const previousData = cache.data
    const optimisticData = updateFn(previousData)
    
    cache.mutate(optimisticData, false)
    
    try {
      const result = await action()
      await cache.revalidate()
      return result
    } catch (error) {
      if (previousData) {
        cache.mutate(previousData, false)
      }
      throw error
    }
  }, [cache])

  return {
    ...cache,
    optimisticUpdate,
  }
}

export function clearCache(key?: string) {
  if (key) {
    globalCache.delete(key)
  } else {
    globalCache.clear()
  }
}

export function getCache<T>(key: string): T | undefined {
  const cached = globalCache.get(key) as CacheEntry<T> | undefined
  return cached?.data
}

export function setCache<T>(key: string, data: T) {
  globalCache.set(key, {
    data,
    timestamp: Date.now(),
    isValidating: false,
    error: null,
  })
}
