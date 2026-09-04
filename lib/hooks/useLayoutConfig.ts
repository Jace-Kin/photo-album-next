'use client'

import { useMemo } from 'react'
import { useResponsive, BREAKPOINTS, type Breakpoint } from './useBreakpoint'
import { useMounted } from './useMounted'

export interface SpacingConfig {
  column: number
  row: number
  container: number
}

export const SPACING_CONFIG: Record<Breakpoint, SpacingConfig> = {
  xs: { column: 4, row: 4, container: 12 },
  sm: { column: 6, row: 6, container: 16 },
  md: { column: 8, row: 8, container: 20 },
  lg: { column: 10, row: 10, container: 24 },
  xl: { column: 12, row: 12, container: 32 },
  '2xl': { column: 14, row: 14, container: 40 },
  '3xl': { column: 16, row: 16, container: 48 },
}

export function useSpacing(): SpacingConfig {
  const { breakpoint } = useResponsive()
  return useMemo(() => SPACING_CONFIG[breakpoint], [breakpoint])
}

export function useSpacingSafe(): SpacingConfig {
  const mounted = useMounted()
  const spacing = useSpacing()
  return useMemo(() => {
    if (!mounted) return SPACING_CONFIG['xs']
    return spacing
  }, [mounted, spacing])
}

export interface MasonryConfig {
  columns: number
  gap: number
}

function getOrientation(): 'portrait' | 'landscape' {
  if (typeof window === 'undefined') return 'landscape'
  return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape'
}

export function useMasonryConfig(): MasonryConfig {
  const { breakpoint } = useResponsive()
  const isLandscape = getOrientation() === 'landscape'
  const mounted = useMounted()

  return useMemo(() => {
    // 竖屏列数按"每列 250~380px 密度目标"独立成表,不再机械减 1:
    // 手机竖屏 375 宽与 iPad 竖屏 768 宽差一倍,一条减法公式覆盖不了。
    // 横屏仍用基础表。两表对照(宽度档):
    //   xs 0-413:  横 2 / 竖 2     md 640-767:   横 3 / 竖 2
    //   sm 414-639: 横 2 / 竖 2    lg 768-1023:  横 3 / 竖 3
    //   xl 1024-1279: 横 4 / 竖 4  2xl 1280-1535: 横 5 / 竖 5
    //   3xl >=1536:  横 6 / 竖 6
    const baseColumns: Record<Breakpoint, number> = {
      xs: 2, sm: 2, md: 3, lg: 3, xl: 4, '2xl': 5, '3xl': 6,
    }
    const portraitColumns: Record<Breakpoint, number> = {
      xs: 2, sm: 2, md: 2, lg: 3, xl: 4, '2xl': 5, '3xl': 6,
    }
    const cols = isLandscape ? baseColumns[breakpoint] : portraitColumns[breakpoint]
    const gap = breakpoint === 'xs' ? 4 : breakpoint === 'sm' ? 6 : 8
    return mounted ? { columns: cols, gap } : { columns: 2, gap: 4 }
  }, [breakpoint, isLandscape, mounted])
}

export function useMasonryConfigSafe() {
  const mounted = useMounted()
  const masonryConfig = useMasonryConfig()
  return useMemo(() => {
    if (!mounted) return { columns: 2, gap: 4 }
    return masonryConfig
  }, [mounted, masonryConfig])
}

export interface GridConfig {
  columns: number
  gap: number
}

export function useGridConfig(): GridConfig {
  const { breakpoint } = useResponsive()
  return useMemo(() => {
    const cols: Record<Breakpoint, number> = {
      xs: 1, sm: 2, md: 2, lg: 3, xl: 4, '2xl': 5, '3xl': 6,
    }
    return { columns: cols[breakpoint], gap: breakpoint === 'xs' ? 8 : 16 }
  }, [breakpoint])
}

export type HeightBreakpoint = 'short' | 'medium' | 'tall'

export interface WelcomeHeightConfig {
  height: number
  minHeight: number
  maxHeight: number
}

export const WELCOME_HEIGHT_BREAKPOINTS = {
  short: { maxHeight: 500 },
  medium: { minHeight: 500, maxHeight: 700 },
  tall: { minHeight: 700 },
} as const

export const WELCOME_HEIGHT_CONFIG: Record<Breakpoint, Record<HeightBreakpoint, WelcomeHeightConfig>> = {
  xs: { short: { height: 140, minHeight: 120, maxHeight: 160 }, medium: { height: 180, minHeight: 150, maxHeight: 200 }, tall: { height: 200, minHeight: 160, maxHeight: 240 } },
  sm: { short: { height: 160, minHeight: 140, maxHeight: 180 }, medium: { height: 200, minHeight: 170, maxHeight: 220 }, tall: { height: 220, minHeight: 180, maxHeight: 260 } },
  md: { short: { height: 180, minHeight: 160, maxHeight: 200 }, medium: { height: 220, minHeight: 190, maxHeight: 250 }, tall: { height: 240, minHeight: 200, maxHeight: 280 } },
  lg: { short: { height: 220, minHeight: 200, maxHeight: 250 }, medium: { height: 260, minHeight: 230, maxHeight: 290 }, tall: { height: 280, minHeight: 240, maxHeight: 320 } },
  xl: { short: { height: 260, minHeight: 240, maxHeight: 290 }, medium: { height: 300, minHeight: 270, maxHeight: 330 }, tall: { height: 320, minHeight: 280, maxHeight: 360 } },
  '2xl': { short: { height: 300, minHeight: 280, maxHeight: 330 }, medium: { height: 340, minHeight: 310, maxHeight: 370 }, tall: { height: 360, minHeight: 320, maxHeight: 400 } },
  '3xl': { short: { height: 340, minHeight: 320, maxHeight: 380 }, medium: { height: 380, minHeight: 350, maxHeight: 420 }, tall: { height: 400, minHeight: 360, maxHeight: 440 } },
}

function getHeightBreakpoint(height: number): HeightBreakpoint {
  if (height < 500) return 'short'
  if (height <= 700) return 'medium'
  return 'tall'
}

export function useWelcomeHeight(): WelcomeHeightConfig {
  const { breakpoint, height } = useResponsive()
  return useMemo(() => {
    const hb = getHeightBreakpoint(height)
    return WELCOME_HEIGHT_CONFIG[breakpoint][hb]
  }, [breakpoint, height])
}