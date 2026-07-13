'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

interface RGB {
  r: number
  g: number
  b: number
}

interface UseDynamicColorOptions {
  sampleRegion?: {
    x: number
    y: number
    width: number
    height: number
  }
  throttleMs?: number
}

export function useDynamicColor(
  imageElement: HTMLImageElement | null,
  options: UseDynamicColorOptions = {}
) {
  const { sampleRegion, throttleMs = 100 } = options
  const [color, setColor] = useState<RGB>({ r: 255, g: 255, b: 255 })
  const lastUpdateTime = useRef(0)
  const colorCache = useRef<Map<string, RGB>>(new Map())

  const getComplementaryColor = useCallback((rgb: RGB): RGB => {
    return {
      r: 255 - rgb.r,
      g: 255 - rgb.g,
      b: 255 - rgb.b,
    }
  }, [])

  const getAverageColor = useCallback(
    (img: HTMLImageElement): RGB => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return { r: 128, g: 128, b: 128 }

      const rect = img.getBoundingClientRect()
      canvas.width = rect.width
      canvas.height = rect.height

      try {
        ctx.drawImage(img, 0, 0, rect.width, rect.height)
      } catch {
        return { r: 128, g: 128, b: 128 }
      }

      let sampleX = 0
      let sampleY = 0
      let sampleWidth = rect.width
      let sampleHeight = rect.height

      if (sampleRegion) {
        sampleX = Math.floor((sampleRegion.x / 100) * rect.width)
        sampleY = Math.floor((sampleRegion.y / 100) * rect.height)
        sampleWidth = Math.floor((sampleRegion.width / 100) * rect.width)
        sampleHeight = Math.floor((sampleRegion.height / 100) * rect.height)
      } else {
        sampleY = Math.floor(rect.height * 0.35)
        sampleHeight = Math.floor(rect.height * 0.3)
      }

      sampleWidth = Math.max(1, Math.min(sampleWidth, rect.width - sampleX))
      sampleHeight = Math.max(1, Math.min(sampleHeight, rect.height - sampleY))

      let imageData: ImageData
      try {
        imageData = ctx.getImageData(sampleX, sampleY, sampleWidth, sampleHeight)
      } catch {
        return { r: 128, g: 128, b: 128 }
      }

      const data = imageData.data
      let r = 0,
        g = 0,
        b = 0,
        count = 0

      const step = Math.max(1, Math.floor(data.length / 4 / 1000))

      for (let i = 0; i < data.length; i += 4 * step) {
        r += data[i]
        g += data[i + 1]
        b += data[i + 2]
        count++
      }

      return {
        r: Math.round(r / count),
        g: Math.round(g / count),
        b: Math.round(b / count),
      }
    },
    [sampleRegion]
  )

  const updateColor = useCallback(() => {
    if (!imageElement) return

    const now = Date.now()
    if (now - lastUpdateTime.current < throttleMs) return
    lastUpdateTime.current = now

    const cacheKey = imageElement.src
    const cached = colorCache.current.get(cacheKey)

    if (cached) {
      setColor(cached)
      return
    }

    if (!imageElement.complete) return

    const avgColor = getAverageColor(imageElement)
    const complementaryColor = getComplementaryColor(avgColor)

    colorCache.current.set(cacheKey, complementaryColor)
    setColor(complementaryColor)
  }, [imageElement, throttleMs, getAverageColor, getComplementaryColor])

  useEffect(() => {
    if (!imageElement) return

    if (imageElement.complete) {
      updateColor()
    }

    const handleLoad = () => updateColor()
    imageElement.addEventListener('load', handleLoad)

    return () => {
      imageElement.removeEventListener('load', handleLoad)
    }
  }, [imageElement, updateColor])

  useEffect(() => {
    updateColor()
  }, [updateColor])

  const colorString = `rgb(${color.r}, ${color.g}, ${color.b})`

  return {
    color,
    colorString,
    updateColor,
  }
}

export function useDynamicTitleColor() {
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(null)
  const [titleRegion, setTitleRegion] = useState<{
    x: number
    y: number
    width: number
    height: number
  }>({ x: 0, y: 35, width: 100, height: 30 })

  const { colorString, updateColor } = useDynamicColor(imageElement, {
    sampleRegion: titleRegion,
    throttleMs: 200,
  })

  return {
    setImageElement,
    setTitleRegion,
    titleColor: colorString,
    updateColor,
  }
}
