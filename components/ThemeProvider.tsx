'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import { usePhotoStore } from '@/lib/store'

const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = usePhotoStore((state) => state.theme)
  const themeSource = usePhotoStore((state) => state.themeSource)
  const setThemeFromSystem = usePhotoStore((state) => state.setThemeFromSystem)
  const [mounted, setMounted] = useState(false)

  // On mount, sync with store theme immediately to avoid flash
  useLayoutEffect(() => {
    const root = document.documentElement
    
    root.classList.add('theme-transition')
    
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
    
    const timeout = setTimeout(() => {
      root.classList.remove('theme-transition')
    }, 0)
    
    return () => clearTimeout(timeout)
  }, [theme])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (themeSource !== 'system') return

    const systemTheme = getSystemTheme()
    setThemeFromSystem(systemTheme)

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => {
      setThemeFromSystem(e.matches ? 'dark' : 'light')
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [themeSource, setThemeFromSystem])

  // Always render children - don't hide content during SSR hydration
  return <>{children}</>
}
