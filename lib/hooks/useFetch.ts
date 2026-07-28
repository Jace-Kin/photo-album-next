'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'

interface FetchState<T> {
  data: T | null
  error: Error | null
  isLoading: boolean
  isValidating: boolean
}

interface FetchOptions<T> extends RequestInit {
  initialData?: T
  revalidateOnFocus?: boolean
  revalidateOnReconnect?: boolean
  refreshInterval?: number
  dedupingInterval?: number
  onSuccess?: (data: T) => void
  onError?: (error: Error) => void
}

const globalCache = new Map<string, { data: unknown; timestamp: number }>()
const pendingRequests = new Map<string, Promise<unknown>>()

function getCachedData<T>(key: string, dedupingInterval: number): T | null {
  const cached = globalCache.get(key)
  if (cached && Date.now() - cached.timestamp < dedupingInterval) {
    return cached.data as T
  }
  return null
}

function setCachedData<T>(key: string, data: T): void {
  globalCache.set(key, { data, timestamp: Date.now() })
}

export function useFetch<T = unknown>(
  url: string | null,
  options: FetchOptions<T> = {}
): FetchState<T> & { mutate: (data: T) => void; revalidate: () => void } {
  const {
    initialData,
    revalidateOnFocus = true,
    revalidateOnReconnect = true,
    refreshInterval = 0,
    dedupingInterval = 2000,
    onSuccess,
    onError,
    ...fetchOptions
  } = options

  const [state, setState] = useState<FetchState<T>>({
    data: initialData ?? null,
    error: null,
    isLoading: !!url,
    isValidating: false,
  })

  const abortControllerRef = useRef<AbortController | null>(null)
  const key = url || ''

  const fetchData = useCallback(async (isRevalidation = false) => {
    if (!url) return

    const cachedData = getCachedData<T>(key, dedupingInterval)
    if (cachedData) {
      setState(prev => ({ ...prev, data: cachedData, isLoading: false }))
      return
    }

    const pendingRequest = pendingRequests.get(key)
    if (pendingRequest) {
      try {
        const data = await pendingRequest as T
        setState({ data, error: null, isLoading: false, isValidating: false })
        return
      } catch {
        // Fall through to make a new request
      }
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    abortControllerRef.current = new AbortController()

    setState(prev => ({ ...prev, isValidating: isRevalidation, isLoading: !isRevalidation }))

    const requestPromise = fetch(url, {
      ...fetchOptions,
      signal: abortControllerRef.current.signal,
    }).then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return response.json() as Promise<T>
    })

    pendingRequests.set(key, requestPromise)

    try {
      const data = await requestPromise
      setCachedData(key, data)
      setState({ data, error: null, isLoading: false, isValidating: false })
      onSuccess?.(data)
      return data
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return
      }
      const error = err instanceof Error ? err : new Error(String(err))
      setState(prev => ({ ...prev, error, isLoading: false, isValidating: false }))
      onError?.(error)
    } finally {
      pendingRequests.delete(key)
    }
    return undefined
  }, [url, key, dedupingInterval, fetchOptions, onSuccess, onError])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (refreshInterval > 0) {
      const interval = setInterval(() => fetchData(true), refreshInterval)
      return () => clearInterval(interval)
    }
    return undefined
  }, [refreshInterval, fetchData])

  useEffect(() => {
    if (!revalidateOnFocus) return

    const handleFocus = () => fetchData(true)
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [revalidateOnFocus, fetchData])

  useEffect(() => {
    if (!revalidateOnReconnect) return

    const handleOnline = () => fetchData(true)
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [revalidateOnReconnect, fetchData])

  const mutate = useCallback((data: T) => {
    setCachedData(key, data)
    setState(prev => ({ ...prev, data }))
  }, [key])

  const revalidate = useCallback(() => {
    globalCache.delete(key)
    fetchData(true)
  }, [key, fetchData])

  return { ...state, mutate, revalidate }
}

export function usePrefetchData<T = unknown>(
  url: string,
  options: Omit<FetchOptions<T>, 'initialData'> = {}
): () => Promise<T> {
  const { dedupingInterval = 2000, ...fetchOptions } = options

  return useCallback(async () => {
    const cachedData = getCachedData<T>(url, dedupingInterval)
    if (cachedData) {
      return cachedData
    }

    const response = await fetch(url, fetchOptions)
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const data = await response.json() as T
    setCachedData(url, data)
    return data
  }, [url, dedupingInterval, fetchOptions])
}

export function clearFetchCache(pattern?: string): void {
  if (pattern) {
    for (const key of globalCache.keys()) {
      if (key.includes(pattern)) {
        globalCache.delete(key)
      }
    }
  } else {
    globalCache.clear()
  }
}
