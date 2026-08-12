'use client'

import { useSyncExternalStore, useMemo } from 'react'
import { useResponsive } from './useBreakpoint'

export type DprLevel = '1x' | '1.5x' | '2x' | '3x'

export interface DevicePixelRatioInfo {
  dpr: number
  dprLevel: DprLevel
  isHighDpi: boolean
  isRetina: boolean
}

const SSR_DPR_INFO: DevicePixelRatioInfo = {
  dpr: 1, dprLevel: '1x', isHighDpi: false, isRetina: false,
}

function getDprInfo(): DevicePixelRatioInfo {
  if (typeof window === 'undefined') return SSR_DPR_INFO
  const dpr = window.devicePixelRatio || 1
  let dprLevel: DprLevel
  if (dpr >= 3) dprLevel = '3x'
  else if (dpr >= 2) dprLevel = '2x'
  else if (dpr >= 1.5) dprLevel = '1.5x'
  else dprLevel = '1x'
  return { dpr, dprLevel, isHighDpi: dpr >= 1.5, isRetina: dpr >= 2 }
}

let cachedDpr = SSR_DPR_INFO
let dprTimer: ReturnType<typeof setTimeout> | null = null
let lastSubscribeMql: MediaQueryList | null = null

function subscribeDpr(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  cachedDpr = getDprInfo()
  const handle = () => {
    if (dprTimer) clearTimeout(dprTimer)
    dprTimer = setTimeout(() => {
      cachedDpr = getDprInfo()
      callback()
    }, 150)
  }
  lastSubscribeMql = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)')
  lastSubscribeMql.addEventListener('change', handle)
  window.addEventListener('resize', handle, { passive: true })
  return () => {
    if (lastSubscribeMql) lastSubscribeMql.removeEventListener('change', handle)
    window.removeEventListener('resize', handle)
    if (dprTimer) clearTimeout(dprTimer)
  }
}

function getDprSnapshot(): DevicePixelRatioInfo {
  if (cachedDpr === SSR_DPR_INFO && typeof window !== 'undefined') {
    cachedDpr = getDprInfo()
  }
  return cachedDpr
}

export function useDevicePixelRatio(): DevicePixelRatioInfo {
  return useSyncExternalStore(subscribeDpr, getDprSnapshot, () => SSR_DPR_INFO)
}

export function useImageQuality(): number {
  const { dprLevel } = useDevicePixelRatio()
  return useMemo(() => {
    const qualityMap: Record<DprLevel, number> = { '1x': 75, '1.5x': 80, '2x': 85, '3x': 90 }
    return qualityMap[dprLevel]
  }, [dprLevel])
}
