'use client'

import { useSyncExternalStore } from 'react'

// Orientation hook - kept in useResponsive for convenience

export type Orientation = 'portrait' | 'landscape'

export interface OrientationInfo {
  orientation: Orientation
  isPortrait: boolean
  isLandscape: boolean
}

// SSR-safe default and module-level cache for stable snapshot reference.
const SSR_ORIENTATION_INFO: OrientationInfo = {
  orientation: 'landscape', isPortrait: false, isLandscape: true,
}
let cachedOrientation = SSR_ORIENTATION_INFO

function computeOrientation(): OrientationInfo {
  if (typeof window === 'undefined') return SSR_ORIENTATION_INFO
  const isPortrait = window.innerHeight > window.innerWidth
  return { orientation: isPortrait ? 'portrait' : 'landscape', isPortrait, isLandscape: !isPortrait }
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null
function subscribeOrientation(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  // refresh cached snapshot at subscribe time so the first getSnapshot after
  // hydration returns the real client value (triggers the hydration rerender).
  cachedOrientation = computeOrientation()
  const handle = () => {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      cachedOrientation = computeOrientation()
      callback()
    }, 150)
  }
  window.addEventListener('orientationchange', handle)
  window.addEventListener('resize', handle, { passive: true })
  if (window.screen?.orientation) {
    window.screen.orientation.addEventListener('change', handle)
  }
  return () => {
    window.removeEventListener('orientationchange', handle)
    window.removeEventListener('resize', handle)
    if (window.screen?.orientation) {
      window.screen.orientation.removeEventListener('change', handle)
    }
    if (debounceTimer) clearTimeout(debounceTimer)
  }
}

function getOrientationSnapshot(): OrientationInfo {
  // lazy compute once on client to keep ref stable across renders until a change
  if (cachedOrientation === SSR_ORIENTATION_INFO && typeof window !== 'undefined') {
    cachedOrientation = computeOrientation()
  }
  return cachedOrientation
}

/** 控件方向信息:portrait / landscape。SSR 与首帧返回 landscape 默认,避免 hydration mismatch。 */
export function useOrientation(): OrientationInfo {
  return useSyncExternalStore(
    subscribeOrientation,
    getOrientationSnapshot,
    () => SSR_ORIENTATION_INFO,
  )
}
