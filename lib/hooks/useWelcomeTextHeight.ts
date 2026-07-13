'use client'

import { useState, useEffect, useCallback, useRef, type RefObject } from 'react'
import { useWindowSize } from './useBreakpoint'

interface UseWelcomeTextHeightOptions {
  padding?: number
  minHeight?: number
}

export function useWelcomeTextHeight(
  textRef: RefObject<{ getTextHeight: () => number } | null>,
  options: UseWelcomeTextHeightOptions = {}
) {
  const { padding = 32, minHeight = 100 } = options
  const { width, height } = useWindowSize()
  const [containerHeight, setContainerHeight] = useState(minHeight)
  const rafRef = useRef<number | null>(null)

  const calculateHeight = useCallback(() => {
    if (textRef.current) {
      const textHeight = textRef.current.getTextHeight()
      const newHeight = Math.max(textHeight + padding, minHeight)
      setContainerHeight(newHeight)
    }
  }, [textRef, padding, minHeight])

  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => calculateHeight())
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [calculateHeight, width, height])

  useEffect(() => {
    const timer = setTimeout(calculateHeight, 100)
    return () => clearTimeout(timer)
  }, [calculateHeight])

  return containerHeight
}