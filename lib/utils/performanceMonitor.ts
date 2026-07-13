import { getMemoryInfo, formatBytes } from './memoryManager'
import { getCacheStats } from './cacheManager'

export interface PerformanceReport {
  timestamp: number
  memory: {
    used: string
    total: string
    limit: string
    usedPercent: string
  } | null
  cache: {
    imageCount: number
    imageSize: string
    dataCount: number
    dataSize: string
  }
  timing: {
    domContentLoaded: number
    load: number
    domInteractive: number
  }
}

export function generatePerformanceReport(): PerformanceReport {
  const memoryInfo = getMemoryInfo()
  const cacheStats = getCacheStats()
  
  const timing = performance.timing || performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  
  let domContentLoaded = 0
  let load = 0
  let domInteractive = 0
  
  if (timing) {
    if ('domContentLoadedEventEnd' in timing) {
      domContentLoaded = timing.domContentLoadedEventEnd - timing.fetchStart
      load = timing.loadEventEnd - timing.fetchStart
      domInteractive = timing.domInteractive - timing.fetchStart
    } else {
      const navTiming = timing as PerformanceNavigationTiming
      domContentLoaded = navTiming.domContentLoadedEventEnd
      load = navTiming.loadEventEnd
      domInteractive = navTiming.domInteractive
    }
  }
  
  return {
    timestamp: Date.now(),
    memory: memoryInfo ? {
      used: formatBytes(memoryInfo.usedJSHeapSize),
      total: formatBytes(memoryInfo.totalJSHeapSize),
      limit: formatBytes(memoryInfo.jsHeapSizeLimit),
      usedPercent: ((memoryInfo.usedJSHeapSize / memoryInfo.jsHeapSizeLimit) * 100).toFixed(1) + '%',
    } : null,
    cache: {
      imageCount: cacheStats.image.count,
      imageSize: formatBytes(cacheStats.image.size),
      dataCount: cacheStats.data.count,
      dataSize: formatBytes(cacheStats.data.size),
    },
    timing: {
      domContentLoaded,
      load,
      domInteractive,
    },
  }
}

export function logPerformanceReport(): void {
  const report = generatePerformanceReport()
  
  console.group('馃搳 Performance Report')
  
  if (report.memory) {
    console.log('馃捑 Memory:')
    console.log(`  Used: ${report.memory.used} / ${report.memory.limit} (${report.memory.usedPercent})`)
  }
  
  console.log('馃摝 Cache:')
  console.log(`  Images: ${report.cache.imageCount} (${report.cache.imageSize})`)
  console.log(`  Data: ${report.cache.dataCount} (${report.cache.dataSize})`)
  
  console.log('鈴憋笍 Timing:')
  console.log(`  DOM Content Loaded: ${report.timing.domContentLoaded}ms`)
  console.log(`  Load: ${report.timing.load}ms`)
  
  console.groupEnd()
}

declare global {
  interface Window {
    __performanceReport?: () => PerformanceReport
    __logPerformance?: () => void
  }
}

if (typeof window !== 'undefined') {
  window.__performanceReport = generatePerformanceReport
  window.__logPerformance = logPerformanceReport
}
