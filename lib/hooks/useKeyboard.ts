'use client'

import { useEffect, useCallback } from 'react'

interface KeyboardShortcuts {
  onEscape?: () => void
  onSpace?: () => void
  onArrowLeft?: () => void
  onArrowRight?: () => void
  onArrowUp?: () => void
  onArrowDown?: () => void
  onEnter?: () => void
  enabled?: boolean
}

export function useKeyboard(shortcuts: KeyboardShortcuts) {
  const {
    onEscape,
    onSpace,
    onArrowLeft,
    onArrowRight,
    onArrowUp,
    onArrowDown,
    onEnter,
    enabled = true,
  } = shortcuts

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return

      switch (event.key) {
        case 'Escape':
          onEscape?.()
          break
        case ' ':
          event.preventDefault()
          onSpace?.()
          break
        case 'ArrowLeft':
          event.preventDefault()
          onArrowLeft?.()
          break
        case 'ArrowRight':
          event.preventDefault()
          onArrowRight?.()
          break
        case 'ArrowUp':
          event.preventDefault()
          onArrowUp?.()
          break
        case 'ArrowDown':
          event.preventDefault()
          onArrowDown?.()
          break
        case 'Enter':
          onEnter?.()
          break
      }
    },
    [enabled, onEscape, onSpace, onArrowLeft, onArrowRight, onArrowUp, onArrowDown, onEnter]
  )

  useEffect(() => {
    if (enabled) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
    return undefined
  }, [enabled, handleKeyDown])
}
