'use client'

import { useSyncExternalStore, useMemo } from 'react'
import { useMounted } from './useMounted'

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'

export const BREAKPOINTS = {
  xs: { min: 0, max: 413 },
  sm: { min: 414, max: 639 },
  md: { min: 640, max: 767 },
  lg: { min: 768, max: 1023 },
  xl: { min: 1024, max: 1279 },
  '2xl': { min: 1280, max: 1535 },
  '3xl': { min: 1536, max: Infinity },
} as const

export interface ResponsiveInfo {
  breakpoint: Breakpoint
  width: number
  height: number
  config: typeof BREAKPOINTS[Breakpoint]
}

const SSR_RESPONSIVE_INFO: ResponsiveInfo = {
  breakpoint: 'xs', width: 0, height: 0, config: BREAKPOINTS.xs,
}

function getBreakpointFromWidth(width: number): Breakpoint {
  if (width >= 1536) return '3xl'
  if (width >= 1280) return '2xl'
  if (width >= 1024) return 'xl'
  if (width >= 768) return 'lg'
  if (width >= 640) return 'md'
  if (width >= 414) return 'sm'
  return 'xs'
}

function computeResponsiveInfo(): ResponsiveInfo {
  if (typeof window === 'undefined') return SSR_RESPONSIVE_INFO
  const width = window.innerWidth
  const height = window.innerHeight
  const breakpoint = getBreakpointFromWidth(width)
  return { breakpoint, width, height, config: BREAKPOINTS[breakpoint] }
}

let cachedResponsive = SSR_RESPONSIVE_INFO
let resizeTimer: ReturnType<typeof setTimeout> | null = null

function subscribeResponsive(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  cachedResponsive = computeResponsiveInfo()
  const handle = () => {
    if (resizeTimer) clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      cachedResponsive = computeResponsiveInfo()
      callback()
    }, 150)
  }
  window.addEventListener('resize', handle, { passive: true })
  return () => {
    window.removeEventListener('resize', handle)
    if (resizeTimer) clearTimeout(resizeTimer)
  }
}

function getResponsiveSnapshot(): ResponsiveInfo {
  if (cachedResponsive === SSR_RESPONSIVE_INFO && typeof window !== 'undefined') {
    cachedResponsive = computeResponsiveInfo()
  }
  return cachedResponsive
}

export function useResponsive(): ResponsiveInfo {
  return useSyncExternalStore(
    subscribeResponsive,
    getResponsiveSnapshot,
    () => SSR_RESPONSIVE_INFO,
  )
}

export function useBreakpoint(): Breakpoint {
  const { breakpoint } = useResponsive()
  return breakpoint
}

export function useWindowSize(): { width: number; height: number } {
  const { width, height } = useResponsive()
  return { width, height }
}

export function useResponsiveSafe(): ResponsiveInfo {
  const mounted = useMounted()
  const responsive = useResponsive()
  return useMemo(() => {
    if (!mounted) return SSR_RESPONSIVE_INFO
    return responsive
  }, [mounted, responsive])
}

export type DeviceType = 'phone' | 'tablet' | 'desktop'

export function useIsMobile(): boolean {
  const { breakpoint } = useResponsive()
  return breakpoint === 'xs' || breakpoint === 'sm'
}

export function useIsTablet(): boolean {
  const { breakpoint } = useResponsive()
  return breakpoint === 'md' || breakpoint === 'lg'
}

export function useIsDesktop(): boolean {
  const { breakpoint } = useResponsive()
  return breakpoint === 'xl' || breakpoint === '2xl' || breakpoint === '3xl'
}

export function useDeviceType(): DeviceType {
  const { breakpoint } = useResponsive()
  if (breakpoint === 'xs' || breakpoint === 'sm') return 'phone'
  if (breakpoint === 'md' || breakpoint === 'lg') return 'tablet'
  return 'desktop'
}

// useMediaQuery via useSyncExternalStore: 订阅 matchMedia change,hydration 期间返回 false。
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      if (typeof window === 'undefined') return () => {}
      const mql = window.matchMedia(query)
      const handler = () => callback()
      mql.addEventListener('change', handler)
      return () => mql.removeEventListener('change', handler)
    },
    () => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false),
    () => false,
  )
}
