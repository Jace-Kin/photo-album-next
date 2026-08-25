'use client'

import { useWebVitals } from '@/lib/performance/web-vitals'

// Web Vitals 上报出口(此前 useWebVitals hook 已实现测量但从未挂载,属"建了管道没接水表")。
// 策略:开发环境全量打印;生产环境只在指标达到 needs-improvement/poor 时告警,
// 避免正常用户的控制台噪音。后续若需持久化,在 handleMetric 里接上报接口即可。
export default function WebVitalsReporter() {
  useWebVitals({
    onMetric(metric) {
      const isDev = process.env.NODE_ENV === 'development'
      if (isDev) {
        console.info(
          `[web-vitals] ${metric.name}=${metric.value.toFixed(1)} (${metric.rating})`,
        )
      } else if (metric.rating !== 'good') {
        console.warn(
          `[web-vitals] ${metric.name}=${metric.value.toFixed(1)} 达标情况:${metric.rating}`,
        )
      }
    },
  })
  return null
}
