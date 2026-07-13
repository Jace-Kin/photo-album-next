'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { usePhotoStore } from '../store'
import { AUTO_PLAY_INTERVAL } from '../constants'

export function useAutoPlay(totalPhotos: number) {
  const { isAutoPlaying, setIsAutoPlaying, currentPhotoIndex, setCurrentPhotoIndex } = usePhotoStore()
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const startAutoPlay = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    
    intervalRef.current = setInterval(() => {
      setCurrentPhotoIndex((currentPhotoIndex + 1) % totalPhotos)
    }, AUTO_PLAY_INTERVAL)
    
    setIsAutoPlaying(true)
  }, [totalPhotos, setCurrentPhotoIndex, setIsAutoPlaying, currentPhotoIndex])

  const stopAutoPlay = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setIsAutoPlaying(false)
  }, [setIsAutoPlaying])

  const toggleAutoPlay = useCallback(() => {
    if (isAutoPlaying) {
      stopAutoPlay()
    } else {
      startAutoPlay()
    }
  }, [isAutoPlaying, startAutoPlay, stopAutoPlay])

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [])

  useEffect(() => {
    if (isAutoPlaying && totalPhotos > 0) {
      startAutoPlay()
    }
  }, [isAutoPlaying, totalPhotos, startAutoPlay])

  return {
    isAutoPlaying,
    toggleAutoPlay,
    startAutoPlay,
    stopAutoPlay,
    currentPhotoIndex,
    setCurrentPhotoIndex,
  }
}
