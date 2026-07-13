'use client'

import { useState, useEffect, useMemo, useRef } from 'react'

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

const DEBOUNCE_MS = 150

function getBreakpointFromWidth(width: number): Breakpoint {
  if (width >= 1536) return '3xl'
  if (width >= 1280) return '2xl'
  if (width >= 1024) return 'xl'
  if (width >= 768) return 'lg'
  if (width >= 640) return 'md'
  if (width >= 414) return 'sm'
  return 'xs'
}

function getResponsiveInfo(): ResponsiveInfo {
  if (typeof window === 'undefined') {
    return { breakpoint: 'xs', width: 0, height: 0, config: BREAKPOINTS.xs }
  }
  const width = window.innerWidth
  const height = window.innerHeight
  const breakpoint = getBreakpointFromWidth(width)
  return { breakpoint, width, height, config: BREAKPOINTS[breakpoint] }
}

export function useResponsive(): ResponsiveInfo {
  const [info, setInfo] = useState<ResponsiveInfo>({
    breakpoint: 'xs', width: 0, height: 0, config: BREAKPOINTS.xs,
  })
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResize = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setInfo(getResponsiveInfo()), DEBOUNCE_MS)
    }
    if (!mountedRef.current) { setInfo(getResponsiveInfo()); mountedRef.current = true }
    window.addEventListener('resize', handleResize, { passive: true })
    return () => {
      window.removeEventListener('resize', handleResize)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  return info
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
  const [mounted, setMounted] = useState(false)
  const responsive = useResponsive()
  useEffect(() => { setMounted(true) }, [])
  return useMemo(() => {
    if (!mounted) return { breakpoint: 'xs', width: 0, height: 0, config: BREAKPOINTS['xs'] }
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

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', handler)
    setMatches(mql.matches)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}