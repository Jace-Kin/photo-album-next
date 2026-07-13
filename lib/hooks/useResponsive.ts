'use client'

import { useState, useEffect, useRef } from 'react'

// Orientation hook - kept in useResponsive for convenience
export type Orientation = 'portrait' | 'landscape'

export interface OrientationInfo {
  orientation: Orientation
  isPortrait: boolean
  isLandscape: boolean
}

export function useOrientation(): OrientationInfo {
  const [info, setInfo] = useState<OrientationInfo>({
    orientation: 'landscape', isPortrait: false, isLandscape: true,
  })
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const mountedRef = useRef(false)

  function getOrientationInfo(): OrientationInfo {
    if (typeof window === 'undefined') {
      return { orientation: 'landscape', isPortrait: false, isLandscape: true }
    }
    const isPortrait = window.innerHeight > window.innerWidth
    return { orientation: isPortrait ? 'portrait' : 'landscape', isPortrait, isLandscape: !isPortrait }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleOrientationChange = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setInfo(getOrientationInfo()), 150)
    }
    if (!mountedRef.current) { setInfo(getOrientationInfo()); mountedRef.current = true }
    window.addEventListener('orientationchange', handleOrientationChange)
    window.addEventListener('resize', handleOrientationChange, { passive: true })
    if (window.screen?.orientation) {
      window.screen.orientation.addEventListener('change', handleOrientationChange)
    }
    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange)
      window.removeEventListener('resize', handleOrientationChange)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (window.screen?.orientation) {
        window.screen.orientation.removeEventListener('change', handleOrientationChange)
      }
    }
  }, [])

  return info
}
