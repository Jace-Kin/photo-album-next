// Web Vitals 阈值评级工具。
// 历史说明:本文件曾有 526 行手写 PerformanceObserver 监控实现(useWebVitals/
// usePerformanceBudget),因挂起生产客户端导航于 2026-08-26 移除(commit 059da40
// 抽查定位、2818b74 改用官方 useReportWebVitals 重做上报)。现仅保留阈值与评级,
// 供测试与未来基于官方 API 的上报逻辑复用。

export type MetricName = 'lcp' | 'fid' | 'cls' | 'ttfb' | 'fcp' | 'inp'

export type MetricRating = 'good' | 'needs-improvement' | 'poor'

export interface WebVitalsMetric {
  name: MetricName
  value: number
  rating: MetricRating
  delta: number
  id: string
  timestamp: number
}

export interface ThresholdConfig {
  [key: string]: { good: number; poor: number }
}

/** Google Web Vitals 官方阈值(毫秒;CLS 为无量纲)。 */
export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  lcp: { good: 2500, poor: 4000 },
  fid: { good: 100, poor: 300 },
  cls: { good: 0.1, poor: 0.25 },
  ttfb: { good: 800, poor: 1800 },
  fcp: { good: 1800, poor: 3000 },
  inp: { good: 200, poor: 500 },
}

/** 按官方阈值把指标值评为三档。 */
export function getRating(name: MetricName, value: number): MetricRating {
  const threshold = DEFAULT_THRESHOLDS[name]
  if (!threshold) return 'good'
  if (value <= threshold.good) return 'good'
  if (value <= threshold.poor) return 'needs-improvement'
  return 'poor'
}
