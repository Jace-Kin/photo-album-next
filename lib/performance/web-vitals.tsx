'use client'

import { useEffect, useState, useCallback, useRef } from 'react'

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

export interface PerformanceMetrics {
  lcp: number | null
  fid: number | null
  cls: number | null
  ttfb: number | null
  fcp: number | null
  inp: number | null
}

export interface MetricThresholds {
  good: number
  poor: number
}

export interface ThresholdConfig {
  lcp: MetricThresholds
  fid: MetricThresholds
  cls: MetricThresholds
  ttfb: MetricThresholds
  fcp: MetricThresholds
  inp: MetricThresholds
}

export interface MetricHandler {
  (metric: WebVitalsMetric): void
}

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  lcp: { good: 2500, poor: 4000 },
  fid: { good: 100, poor: 300 },
  cls: { good: 0.1, poor: 0.25 },
  ttfb: { good: 800, poor: 1800 },
  fcp: { good: 1800, poor: 3000 },
  inp: { good: 200, poor: 500 },
}

export function getRating(
  name: MetricName,
  value: number,
  thresholds: ThresholdConfig = DEFAULT_THRESHOLDS
): MetricRating {
  const threshold = thresholds[name]
  if (!threshold) return 'good'

  if (value <= threshold.good) return 'good'
  if (value <= threshold.poor) return 'needs-improvement'
  return 'poor'
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export interface UseWebVitalsOptions {
  onMetric?: MetricHandler
  reportAllChanges?: boolean
  thresholds?: Partial<ThresholdConfig>
}

export interface UseWebVitalsReturn {
  metrics: PerformanceMetrics
  onMetric: (handler: MetricHandler) => void
  getReport: () => WebVitalsMetric[]
  getScore: () => { name: string; score: number; rating: MetricRating }[]
  resetMetrics: () => void
}

export function useWebVitals(options: UseWebVitalsOptions = {}): UseWebVitalsReturn {
  const { onMetric: externalOnMetric, reportAllChanges = false, thresholds: customThresholds } = options

  const thresholds = { ...DEFAULT_THRESHOLDS, ...customThresholds }

  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    lcp: null,
    fid: null,
    cls: null,
    ttfb: null,
    fcp: null,
    inp: null,
  })

  const customHandlersRef = useRef<MetricHandler[]>([])
  const previousValuesRef = useRef<Partial<PerformanceMetrics>>({})
  const clsValueRef = useRef<number>(0)
  const inpEntriesRef = useRef<number[]>([])

  const notifyHandlers = useCallback((metric: WebVitalsMetric) => {
    if (externalOnMetric) {
      externalOnMetric(metric)
    }
    customHandlersRef.current.forEach((handler) => {
      try {
        handler(metric)
      } catch (error) {
        console.error('Error in metric handler:', error)
      }
    })
  }, [externalOnMetric])

  const createMetric = useCallback(
    (name: MetricName, value: number, delta: number = 0): WebVitalsMetric => {
      return {
        name,
        value,
        rating: getRating(name, value, thresholds),
        delta,
        id: generateId(),
        timestamp: Date.now(),
      }
    },
    [thresholds]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleLCP = (entry: PerformanceEntry) => {
      const value = entry.startTime
      const previous = previousValuesRef.current.lcp
      const delta = previous !== undefined && previous !== null ? value - previous : value

      setMetrics((prev) => ({ ...prev, lcp: value }))
      previousValuesRef.current.lcp = value

      notifyHandlers(createMetric('lcp', value, delta))
    }

    const handleFID = (entry: PerformanceEventTiming) => {
      const value = entry.processingStart - entry.startTime
      setMetrics((prev) => ({ ...prev, fid: value }))
      notifyHandlers(createMetric('fid', value, value))
    }

    const handleCLS = (entry: LayoutShiftEntry) => {
      if (!entry.hadRecentInput) {
        clsValueRef.current += entry.value
        const value = clsValueRef.current
        const previous = previousValuesRef.current.cls || 0
        const delta = value - previous

        setMetrics((prev) => ({ ...prev, cls: value }))
        previousValuesRef.current.cls = value

        if (reportAllChanges) {
          notifyHandlers(createMetric('cls', value, delta))
        }
      }
    }

    const handleTTFB = (entry: PerformanceNavigationTiming) => {
      const value = entry.responseStart - entry.requestStart
      setMetrics((prev) => ({ ...prev, ttfb: value }))
      notifyHandlers(createMetric('ttfb', value, value))
    }

    const handleFCP = (entry: PerformanceEntry) => {
      const value = entry.startTime
      setMetrics((prev) => ({ ...prev, fcp: value }))
      notifyHandlers(createMetric('fcp', value, value))
    }

    const handleINP = (entry: PerformanceEventTiming) => {
      if (entry.interactionId) {
        const duration = entry.duration
        inpEntriesRef.current.push(duration)

        inpEntriesRef.current.sort((a, b) => b - a)
        const topEntries = inpEntriesRef.current.slice(0, 10)
        const value =
          topEntries.length > 0
            ? topEntries.reduce((sum, val) => sum + val, 0) / topEntries.length
            : 0

        const previous = previousValuesRef.current.inp || 0
        const delta = value - previous

        setMetrics((prev) => ({ ...prev, inp: value }))
        previousValuesRef.current.inp = value

        if (reportAllChanges) {
          notifyHandlers(createMetric('inp', value, delta))
        }
      }
    }

    const observer = new PerformanceObserver((list) => {
      list.getEntries().forEach((entry) => {
        switch (entry.entryType) {
          case 'largest-contentful-paint':
            handleLCP(entry)
            break
          case 'first-input':
            handleFID(entry as PerformanceEventTiming)
            break
          case 'layout-shift':
            handleCLS(entry as LayoutShiftEntry)
            break
          case 'navigation':
            handleTTFB(entry as PerformanceNavigationTiming)
            break
          case 'paint':
            if (entry.name === 'first-contentful-paint') {
              handleFCP(entry)
            }
            break
          case 'event':
            handleINP(entry as PerformanceEventTiming)
            break
        }
      })
    })

    try {
      observer.observe({
        entryTypes: [
          'largest-contentful-paint',
          'first-input',
          'layout-shift',
          'navigation',
          'paint',
          'event',
        ],
      })
    } catch (e) {
      console.warn('Performance observer not fully supported:', e)
    }

    if (performance.getEntriesByType) {
      const paintEntries = performance.getEntriesByType('paint')
      paintEntries.forEach((entry) => {
        if (entry.name === 'first-contentful-paint') {
          handleFCP(entry)
        }
      })

      const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
      if (navEntries.length > 0) {
        handleTTFB(navEntries[0])
      }
    }

    return () => observer.disconnect()
  }, [notifyHandlers, createMetric, reportAllChanges])

  const onMetric = useCallback((handler: MetricHandler) => {
    customHandlersRef.current.push(handler)
    return () => {
      customHandlersRef.current = customHandlersRef.current.filter((h) => h !== handler)
    }
  }, [])

  const getReport = useCallback((): WebVitalsMetric[] => {
    const report: WebVitalsMetric[] = []

    Object.entries(metrics).forEach(([name, value]) => {
      if (value !== null) {
        report.push(createMetric(name as MetricName, value))
      }
    })

    return report
  }, [metrics, createMetric])

  const getScore = useCallback(() => {
    const scores: { name: string; score: number; rating: MetricRating }[] = []

    Object.entries(metrics).forEach(([name, value]) => {
      if (value !== null) {
        const metricName = name as MetricName
        const threshold = thresholds[metricName]
        let score = 100

        if (value > threshold.good) {
          const range = threshold.poor - threshold.good
          const excess = value - threshold.good
          score = Math.max(0, 100 - (excess / range) * 50)
        }

        scores.push({
          name: name.toUpperCase(),
          score: Math.round(score),
          rating: getRating(metricName, value, thresholds),
        })
      }
    })

    return scores
  }, [metrics, thresholds])

  const resetMetrics = useCallback(() => {
    setMetrics({
      lcp: null,
      fid: null,
      cls: null,
      ttfb: null,
      fcp: null,
      inp: null,
    })
    previousValuesRef.current = {}
    clsValueRef.current = 0
    inpEntriesRef.current = []
  }, [])

  return { metrics, onMetric, getReport, getScore, resetMetrics }
}

interface LayoutShiftEntry extends PerformanceEntry {
  value: number
  hadRecentInput: boolean
}

interface PerformanceEventTiming extends PerformanceEntry {
  processingStart: number
  startTime: number
  duration: number
  interactionId?: number
}

export interface BudgetConfig {
  lcp?: number
  fid?: number
  cls?: number
  ttfb?: number
  fcp?: number
  inp?: number
}

export interface BudgetViolation {
  metric: MetricName
  value: number
  budget: number
  type: 'error' | 'warning'
  message: string
}

export interface UsePerformanceBudgetOptions {
  budget: BudgetConfig
  warningThreshold?: number
  onViolation?: (violation: BudgetViolation) => void
}

export interface UsePerformanceBudgetReturn {
  violations: BudgetViolation[]
  warnings: BudgetViolation[]
  errors: BudgetViolation[]
  isWithinBudget: boolean
  hasWarnings: boolean
}

export function usePerformanceBudget(
  options: UsePerformanceBudgetOptions
): UsePerformanceBudgetReturn {
  const { budget, warningThreshold = 0.8, onViolation } = options
  const { metrics } = useWebVitals()
  const [violations, setViolations] = useState<BudgetViolation[]>([])

  useEffect(() => {
    const newViolations: BudgetViolation[] = []

    Object.entries(budget).forEach(([name, budgetValue]) => {
      const metricName = name as MetricName
      const currentValue = metrics[metricName]

      if (currentValue !== null && budgetValue !== undefined) {
        const warningLevel = budgetValue * warningThreshold

        if (currentValue > budgetValue) {
          const violation: BudgetViolation = {
            metric: metricName,
            value: currentValue,
            budget: budgetValue,
            type: 'error',
            message: `${metricName.toUpperCase()} exceeds budget: ${currentValue.toFixed(2)} > ${budgetValue}`,
          }
          newViolations.push(violation)
          if (onViolation) onViolation(violation)
        } else if (currentValue > warningLevel) {
          const violation: BudgetViolation = {
            metric: metricName,
            value: currentValue,
            budget: budgetValue,
            type: 'warning',
            message: `${metricName.toUpperCase()} approaching budget limit: ${currentValue.toFixed(2)} / ${budgetValue} (${Math.round((currentValue / budgetValue) * 100)}%)`,
          }
          newViolations.push(violation)
          if (onViolation) onViolation(violation)
        }
      }
    })

    setViolations(newViolations)
  }, [metrics, budget, warningThreshold, onViolation])

  const warnings = violations.filter((v) => v.type === 'warning')
  const errors = violations.filter((v) => v.type === 'error')

  return {
    violations,
    warnings,
    errors,
    isWithinBudget: errors.length === 0,
    hasWarnings: warnings.length > 0,
  }
}

export interface PerformanceReporterProps {
  budget?: BudgetConfig
  warningThreshold?: number
  showInProduction?: boolean
  logInterval?: number
}

export function PerformanceReporter({
  budget,
  warningThreshold = 0.8,
  showInProduction = false,
  logInterval = 10000,
}: PerformanceReporterProps) {
  const { metrics, getReport, getScore } = useWebVitals()
  const budgetResult = usePerformanceBudget({
    budget: budget || {},
    warningThreshold,
  })

  const isDev = process.env.NODE_ENV === 'development'

  useEffect(() => {
    if (!isDev && !showInProduction) return

    const logMetrics = () => {
      const report = getReport()
      const scores = getScore()

      if (report.length > 0) {
        console.group('妫ｅ啯鎯?Core Web Vitals Report')
        console.table(
          report.map((r) => ({
            Metric: r.name.toUpperCase(),
            Value: r.name === 'cls' ? r.value.toFixed(4) : `${r.value.toFixed(2)}ms`,
            Rating: r.rating,
          }))
        )
        console.groupEnd()
      }

      if (scores.length > 0) {
        console.group('妫ｅ啯鎯?Performance Scores')
        console.table(scores)
        console.groupEnd()
      }

      if (budgetResult.violations.length > 0) {
        console.group('闁宠法濯寸粭?Budget Violations')
        budgetResult.violations.forEach((v) => {
          if (v.type === 'error') {
            console.error(v.message)
          } else {
            console.warn(v.message)
          }
        })
        console.groupEnd()
      }
    }

    logMetrics()
    const interval = setInterval(logMetrics, logInterval)

    return () => clearInterval(interval)
  }, [isDev, showInProduction, getReport, getScore, budgetResult.violations, logInterval])

  if (!isDev && !showInProduction) {
    return null
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '10px',
        right: '10px',
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        color: '#fff',
        padding: '12px 16px',
        borderRadius: '8px',
        fontSize: '12px',
        fontFamily: 'monospace',
        maxWidth: '320px',
        zIndex: 9999,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
      }}
    >
      <div style={{ fontWeight: 'bold', marginBottom: '8px', borderBottom: '1px solid #444', paddingBottom: '4px' }}>
        妫ｅ啯鎯?Web Vitals
      </div>
      {Object.entries(metrics).map(([name, value]) => {
        if (value === null) return null
        const metricName = name as MetricName
        const rating = getRating(metricName, value)
        const ratingColor = rating === 'good' ? '#4ade80' : rating === 'needs-improvement' ? '#fbbf24' : '#f87171'

        return (
          <div key={name} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span>{name.toUpperCase()}</span>
            <span style={{ color: ratingColor }}>
              {name === 'cls' ? value.toFixed(4) : `${value.toFixed(0)}ms`}
            </span>
          </div>
        )
      })}
      {budgetResult.violations.length > 0 && (
        <div style={{ marginTop: '8px', borderTop: '1px solid #444', paddingTop: '8px' }}>
          <div style={{ fontWeight: 'bold', marginBottom: '4px', color: '#fbbf24' }}>
            闁宠法濯寸粭?Budget Alerts ({budgetResult.violations.length})
          </div>
          {budgetResult.violations.map((v, i) => (
            <div key={i} style={{ color: v.type === 'error' ? '#f87171' : '#fbbf24', fontSize: '11px' }}>
              {v.message}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
