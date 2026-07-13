interface CacheEntry<T> {
  data: T
  timestamp: number
  size: number
}

const MAX_CACHE_SIZE = 50 * 1024 * 1024
const MAX_ENTRIES = 100
const CACHE_EXPIRY = 30 * 60 * 1000

class CacheManager<T> {
  private cache = new Map<string, CacheEntry<T>>()
  private totalSize = 0
  
  get(key: string): T | null {
    const entry = this.cache.get(key)
    
    if (!entry) return null
    
    if (Date.now() - entry.timestamp > CACHE_EXPIRY) {
      this.delete(key)
      return null
    }
    
    return entry.data
  }
  
  set(key: string, data: T, size: number = 0): void {
    if (this.cache.has(key)) {
      const existing = this.cache.get(key)!
      this.totalSize -= existing.size
    }
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      size,
    })
    
    this.totalSize += size
    
    this.evictIfNeeded()
  }
  
  delete(key: string): boolean {
    const entry = this.cache.get(key)
    if (entry) {
      this.totalSize -= entry.size
      this.cache.delete(key)
      return true
    }
    return false
  }
  
  has(key: string): boolean {
    return this.cache.has(key)
  }
  
  clear(): void {
    this.cache.clear()
    this.totalSize = 0
  }
  
  getSize(): number {
    return this.totalSize
  }
  
  getCount(): number {
    return this.cache.size
  }
  
  private evictIfNeeded(): void {
    while (
      (this.totalSize > MAX_CACHE_SIZE || this.cache.size > MAX_ENTRIES) &&
      this.cache.size > 0
    ) {
      const oldestKey = this.findOldestKey()
      if (oldestKey) {
        this.delete(oldestKey)
      } else {
        break
      }
    }
  }
  
  private findOldestKey(): string | null {
    let oldestKey: string | null = null
    let oldestTimestamp = Infinity
    
    this.cache.forEach((entry, key) => {
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp
        oldestKey = key
      }
    })
    
    return oldestKey
  }
  
  getStats(): { count: number; size: number; maxSize: number } {
    return {
      count: this.cache.size,
      size: this.totalSize,
      maxSize: MAX_CACHE_SIZE,
    }
  }
}

export const imageCache = new CacheManager<string>()
export const dataCache = new CacheManager<unknown>()

export function clearAllCaches(): void {
  imageCache.clear()
  dataCache.clear()
}

export function getCacheStats(): {
  image: ReturnType<CacheManager<string>['getStats']>
  data: ReturnType<CacheManager<unknown>['getStats']>
} {
  return {
    image: imageCache.getStats(),
    data: dataCache.getStats(),
  }
}
