import { describe, it, expect, beforeEach } from "vitest"
import { getCacheManager, resetCache } from "../lib/cache"

describe("UnifiedCache", () => {
  beforeEach(() => {
    resetCache()
  })

  it("should store and retrieve data", () => {
    const cache = getCacheManager()
    cache.set("key1", { value: 123 }, 100)
    
    const result = cache.get("{key1}")
    expect(result).toEqual({ value: 123 })
  })

  it("should return null for missing keys", () => {
    const cache = getCacheManager()
    expect(cache.get("nonexistent")).toBeNull()
  })

  it("should delete entries", () => {
    const cache = getCacheManager()
    cache.set("key1", "value1", 50)
    cache.delete("key1")
    
    expect(cache.get("key1")).toBeNull()
  })

  it("should report correct stats", () => {
    const cache = getCacheManager()
    cache.set("key1", "hello", 5)
    
    const stats = cache.getStats()
    expect(stats.count).toBe(1)
    expect(stats.size).toBe("5 B")
  })

  it("should clear all entries", () => {
    const cache = getCacheManager()
    cache.set("key1", "value1", 50)
    cache.set("key2", "value2", 50)
    cache.clear()
    
    expect(cache.get("key1")).toBeNull()
    expect(cache.get("key2")).toBeNull()
    expect(cache.getStats().count).toBe(0)
  })
})
