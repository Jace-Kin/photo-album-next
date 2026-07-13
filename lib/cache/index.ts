/**
 * Unified Cache Manager
 * 
 * Provides a single caching layer for:
 * - HTTP API responses (with deduplication)
 * - Computed data (photo grids, collage indices)
 * - Image metadata (dimensions, orientation)
 */

interface CacheEntry<T> {
  data: T
  timestamp: number
  size: number
  ttl?: number
}

const DEFAULT_TTL = 30 * 60 * 1000 // 30 minutes
const MAX_CACHE_SIZE = 50 * 1024 * 1024 // 50MB
const MAX_ENTRIES = 200

class UnifiedCache {
  private cache = new Map<string, CacheEntry<unknown>>()
  private totalSize = 0

  get<T>(key: string, ttl?: number): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined
    if (!entry) return null
    
    const entryTtl = ttl ?? entry.ttl ?? DEFAULT_TTL
    if (Date.now() - entry.timestamp > entryTtl) {
      this.delete(key)
      return null
    }
    
    return entry.data
  }

  set<T>(key: string, data: T, size: number = 0, ttl?: number): void {
    if (this.cache.has(key)) {
      const existing = this.cache.get(key)! as CacheEntry<T>
      this.totalSize -= existing.size
    }
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      size,
      ttl,
    })
    
    this.totalSize += size
    this.evictIfNeeded()
  }

  delete(key: string): boolean {
    const entry = this.cache.get(key)
    if (entry) {
      this.totalSize -= (entry as CacheEntry<unknown>).size
      this.cache.delete(key)
      return true
    }
    return false
  }

  has(key: string): boolean {
    const entry = this.cache.get(key)
    if (!entry) return false
    return Date.now() - (entry as CacheEntry<unknown>).timestamp <= (entry as CacheEntry<unknown>).ttl ?? DEFAULT_TTL
  }

  clear(): void {
    this.cache.clear()
    this.totalSize = 0
  }

  getStats(): { count: number; size: string } {
    return {
      count: this.cache.size,
      size: this.formatBytes(this.totalSize),
    }
  }

  private evictIfNeeded(): void {
    while (this.cache.size > MAX_ENTRIES || this.totalSize > MAX_CACHE_SIZE) {
      const oldestKey = this.cache.keys().next().value as string
      this.delete(oldestKey)
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }
}

// Singleton instance
let instance: UnifiedCache | null = null

export function getCacheManager(): UnifiedCache {
  if (!instance) {
    instance = new UnifiedCache()
  }
  return instance
}

export function resetCache(): void {
  instance = null
}

export default UnifiedCache
