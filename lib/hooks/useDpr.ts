'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { useResponsive } from './useBreakpoint'

export type DprLevel = '1x' | '1.5x' | '2x' | '3x'

export interface DevicePixelRatioInfo {
  dpr: number
  dprLevel: DprLevel
  isHighDpi: boolean
  isRetina: boolean
}

function getDprInfo(): DevicePixelRatioInfo {
  if (typeof window === 'undefined') {
    return { dpr: 1, dprLevel: '1x', isHighDpi: false, isRetina: false }
  }
  const dpr = window.devicePixelRatio || 1
  let dprLevel: DprLevel
  if (dpr >= 3) dprLevel = '3x'
  else if (dpr >= 2) dprLevel = '2x'
  else if (dpr >= 1.5) dprLevel = '1.5x'
  else dprLevel = '1x'
  return { dpr, dprLevel, isHighDpi: dpr >= 1.5, isRetina: dpr >= 2 }
}

export function useDevicePixelRatio(): DevicePixelRatioInfo {
  const [info, setInfo] = useState<DevicePixelRatioInfo>({
    dpr: 1, dprLevel: '1x', isHighDpi: false, isRetina: false,
  })
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleDprChange = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setInfo(getDprInfo()), 150)
    }
    if (!mountedRef.current) { setInfo(getDprInfo()); mountedRef.current = true }
    const mediaQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    mediaQuery.addEventListener('change', handleDprChange)
    window.addEventListener('resize', handleDprChange, { passive: true })
    return () => {
      mediaQuery.removeEventListener('change', handleDprChange)
      window.removeEventListener('resize', handleDprChange)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  return info
}

export function useImageQuality(): number {
  const { dprLevel } = useDevicePixelRatio()
  return useMemo(() => {
    const qualityMap: Record<DprLevel, number> = { '1x': 75, '1.5x': 80, '2x': 85, '3x': 90 }
    return qualityMap[dprLevel]
  }, [dprLevel])
}