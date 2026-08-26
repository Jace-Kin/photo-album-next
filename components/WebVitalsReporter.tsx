'use client'

import { useReportWebVitals } from 'next/web-vitals'

// Web Vitals 上报(官方 useReportWebVitals 实现)。
// 前史:2026-08-26 曾手写 PerformanceObserver 版本挂载在根布局,导致生产模式
// 所有客户端路由转换永久挂起(commit 059da40 移除)。改用 Next 内置 API——
// 它由框架调度、不与路由转换争抢并发渲染。上线时经 E2E 冒烟 + 浏览器双向
// 导航实测验证。
// 策略:开发环境全量打印;生产环境只在 needs-improvement/poor 时告警。
export default function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    const name = metric.name as string
    const value = typeof metric.value === 'number' ? metric.value.toFixed(1) : String(metric.value)
    const rating = (metric as { rating?: string }).rating ?? 'unknown'
    if (process.env.NODE_ENV === 'development') {
      console.info(`[web-vitals] ${name}=${value} (${rating})`)
    } else if (rating !== 'good') {
      console.warn(`[web-vitals] ${name}=${value} 达标情况:${rating}`)
    }
  })
  return null
}
