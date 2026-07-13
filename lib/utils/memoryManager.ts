export interface MemoryInfo {
  usedJSHeapSize: number
  totalJSHeapSize: number
  jsHeapSizeLimit: number
  cacheSize: number
  cacheCount: number
}

type CleanupCallback = () => void

const cleanupCallbacks = new Set<CleanupCallback>()
let isLowMemoryMode = false

export function registerCleanupCallback(callback: CleanupCallback): () => void {
  cleanupCallbacks.add(callback)
  return () => cleanupCallbacks.delete(callback)
}

export function performCleanup(): void {
  cleanupCallbacks.forEach(callback => {
    try {
      callback()
    } catch (error) {
      console.error('Cleanup callback error:', error)
    }
  })
}

export function requestIdleCleanup(): void {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      performCleanup()
    }, { timeout: 2000 })
  } else {
    setTimeout(performCleanup, 1000)
  }
}

export function getMemoryInfo(): MemoryInfo | null {
  const performance = window.performance as Performance & {
    memory?: {
      usedJSHeapSize: number
      totalJSHeapSize: number
      jsHeapSizeLimit: number
    }
  }
  
  if (!performance.memory) {
    return null
  }
  
  return {
    usedJSHeapSize: performance.memory.usedJSHeapSize,
    totalJSHeapSize: performance.memory.totalJSHeapSize,
    jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
    cacheSize: 0,
    cacheCount: 0,
  }
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function isLowMemory(): boolean {
  const info = getMemoryInfo()
  if (!info) return false
  
  const usedRatio = info.usedJSHeapSize / info.jsHeapSizeLimit
  return usedRatio > 0.8
}

export function setLowMemoryMode(enabled: boolean): void {
  isLowMemoryMode = enabled
  if (enabled) {
    performCleanup()
  }
}

export function isInLowMemoryMode(): boolean {
  return isLowMemoryMode
}

export function setupMemoryMonitoring(): () => void {
  const checkMemory = () => {
    if (isLowMemory()) {
      setLowMemoryMode(true)
    }
  }
  
  const interval = setInterval(checkMemory, 30000)
  
  const handleVisibilityChange = () => {
    if (document.hidden) {
      requestIdleCleanup()
    }
  }
  
  document.addEventListener('visibilitychange', handleVisibilityChange)
  
  return () => {
    clearInterval(interval)
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
}

export function measurePerformance<T>(name: string, fn: () => T): T {
  const start = performance.now()
  const result = fn()
  const end = performance.now()
  
  console.log(`[Performance] ${name}: ${(end - start).toFixed(2)}ms`)
  
  return result
}

export async function measureAsyncPerformance<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now()
  const result = await fn()
  const end = performance.now()
  
  console.log(`[Performance] ${name}: ${(end - start).toFixed(2)}ms`)
  
  return result
}
