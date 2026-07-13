'use client'

import { useCallback, useRef, useEffect, useState } from 'react'
import { getPreloadManager, type Priority } from '@/lib/utils/preloadManager'

interface PreloadOptions {
  priority?: Priority
  delay?: number
  concurrency?: number
}

interface PreloadProgress {
  loaded: number
  total: number
  errors: number
}

export function useImagePreload() {
  const [progress, setProgress] = useState<PreloadProgress>({ loaded: 0, total: 0, errors: 0 })
  const preloadedImagesRef = useRef<Set<string>>(new Set())
  const loadingImagesRef = useRef<Set<string>>(new Set())
  const managerRef = useRef(getPreloadManager())

  useEffect(() => {
    const manager = managerRef.current
    const unsubscribe = manager.onProgress((p) => {
      setProgress(p)
    })
    return unsubscribe
  }, [])

  const preloadImage = useCallback((src: string, priority: Priority = 'medium'): Promise<boolean> => {
    if (preloadedImagesRef.current.has(src)) {
      return Promise.resolve(true)
    }

    if (managerRef.current.isLoaded(src)) {
      preloadedImagesRef.current.add(src)
      return Promise.resolve(true)
    }

    if (loadingImagesRef.current.has(src)) {
      return Promise.resolve(true)
    }

    loadingImagesRef.current.add(src)
    managerRef.current.addTask(src, priority)

    return new Promise((resolve) => {
      const checkLoaded = () => {
        if (managerRef.current.isLoaded(src)) {
          preloadedImagesRef.current.add(src)
          loadingImagesRef.current.delete(src)
          resolve(true)
        } else if (managerRef.current.hasError(src)) {
          loadingImagesRef.current.delete(src)
          resolve(false)
        } else {
          setTimeout(checkLoaded, 100)
        }
      }
      checkLoaded()
    })
  }, [])

  const preloadImages = useCallback(async (
    sources: string[],
    options: PreloadOptions = {}
  ): Promise<number> => {
    const { priority = 'medium' } = options
    const validSources = sources.filter(
      src => !preloadedImagesRef.current.has(src) && !loadingImagesRef.current.has(src)
    )

    if (validSources.length === 0) return 0

    const manager = managerRef.current
    validSources.forEach(src => {
      manager.addTask(src, priority)
      loadingImagesRef.current.add(src)
    })

    let loadedCount = 0
    await Promise.all(
      validSources.map(src =>
        preloadImage(src, priority).then(loaded => {
          if (loaded) loadedCount++
        })
      )
    )

    return loadedCount
  }, [preloadImage])

  const preloadCritical = useCallback((sources: string[]): string[] => {
    return managerRef.current.preloadCritical(sources)
  }, [])

  const preloadHigh = useCallback((sources: string[]): string[] => {
    return managerRef.current.preloadHigh(sources)
  }, [])

  const preloadMedium = useCallback((sources: string[]): string[] => {
    return managerRef.current.preloadMedium(sources)
  }, [])

  const preloadLow = useCallback((sources: string[]): string[] => {
    return managerRef.current.preloadLow(sources)
  }, [])

  const isPreloaded = useCallback((src: string): boolean => {
    return preloadedImagesRef.current.has(src) || managerRef.current.isLoaded(src)
  }, [])

  const isLoading = useCallback((src: string): boolean => {
    return loadingImagesRef.current.has(src) || managerRef.current.isLoading(src)
  }, [])

  const clearCache = useCallback(() => {
    preloadedImagesRef.current.clear()
    loadingImagesRef.current.clear()
  }, [])

  const getNetworkInfo = useCallback(() => {
    return managerRef.current.getNetworkInfo()
  }, [])

  const getConfig = useCallback(() => {
    return managerRef.current.getConfig()
  }, [])

  return {
    preloadImage,
    preloadImages,
    preloadCritical,
    preloadHigh,
    preloadMedium,
    preloadLow,
    isPreloaded,
    isLoading,
    clearCache,
    progress,
    getNetworkInfo,
    getConfig,
  }
}

export function useImagePreloader(
  sources: string[],
  enabled: boolean = true,
  options: PreloadOptions = {}
) {
  const { preloadImages, isPreloaded, progress } = useImagePreload()
  const preloadedCountRef = useRef(0)

  useEffect(() => {
    if (!enabled || sources.length === 0) return

    const preload = async () => {
      const count = await preloadImages(sources, options)
      preloadedCountRef.current = count
    }

    const timeoutId = setTimeout(preload, options.delay ?? 100)
    return () => clearTimeout(timeoutId)
  }, [sources, enabled, preloadImages, options])

  return {
    isPreloaded,
    preloadedCount: preloadedCountRef.current,
    progress,
  }
}
