﻿﻿﻿﻿﻿﻿'use client'

import { useEffect, useRef, useCallback, useState } from 'react'

interface OverlayGradientStop {
  position: number
  opacity: number
}

interface DynamicColorTitleProps {
  text: string
  as?: 'h1' | 'h2' | 'p'
  className?: string
  mediaElement: HTMLImageElement | HTMLVideoElement | null
  mediaType?: 'image' | 'video'
  fontSize?: string
  fontFamily?: string
  overlayOpacity?: number
  overlayColor?: { r: number; g: number; b: number }
  overlayGradient?: OverlayGradientStop[]
  fullWidth?: boolean
  fullScreen?: boolean
  allowWrap?: boolean
  lineSpacing?: number
}

function parseFontSize(fontSize: string): number {
  if (fontSize.includes('var(') || fontSize.includes('clamp') || fontSize.includes('calc')) {
    if (typeof window !== 'undefined') {
      const tempDiv = document.createElement('div')
      tempDiv.style.fontSize = fontSize
      tempDiv.style.position = 'absolute'
      tempDiv.style.visibility = 'hidden'
      tempDiv.style.pointerEvents = 'none'
      document.body.appendChild(tempDiv)
      const computedSize = window.getComputedStyle(tempDiv).fontSize
      document.body.removeChild(tempDiv)
      if (computedSize) {
        const parsed = parseFloat(computedSize)
        if (!isNaN(parsed) && parsed > 0) {
          return parsed
        }
      }
    }
    return 48
  }
  
  const match = fontSize.match(/(\d+(?:\.\d+)?)/)
  if (match) {
    const value = parseFloat(match[1])
    if (fontSize.includes('rem')) {
      return value * 16
    } else if (fontSize.includes('em')) {
      return value * 16
    }
    return value
  }
  
  return 48
}

export default function DynamicColorTitle({
  text,
  as = 'h1',
  className = '',
  mediaElement,
  mediaType = 'image',
  fontSize = '48px',
  fontFamily = 'Gilroy, sans-serif',
  overlayOpacity = 0.3,
  overlayColor = { r: 0, g: 0, b: 0 },
  overlayGradient,
  fullWidth = false,
  fullScreen = false,
  allowWrap = false,
  lineSpacing,
}: DynamicColorTitleProps) {
  const canvasRefA = useRef<HTMLCanvasElement>(null)
  const canvasRefB = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [textDimensions, setTextDimensions] = useState({ width: 0, height: 0 })
  const [containerWidth, setContainerWidth] = useState(() => {
    if (typeof window !== 'undefined' && fullScreen) {
      return window.innerWidth
    }
    return 0
  })
  const [isReady, setIsReady] = useState(false)
  const [computedFontSize, setComputedFontSize] = useState(48)
  const [activeCanvas, setActiveCanvas] = useState<'A' | 'B'>('A')
  const activeCanvasRef = useRef<'A' | 'B'>(activeCanvas)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const rafIdRef = useRef<number | null>(null)
  const rvfIdRef = useRef<number | null>(null)
  const transitionTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const prevMediaElementRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null)
  
  const lastCanvasSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 })
  const lastMeasurementsRef = useRef<{ textOffsetX: number; textOffsetY: number }>({ textOffsetX: 0, textOffsetY: 0 })

  useEffect(() => {
    const updateFontSize = () => {
      let fontSizeSet = false
      
      if (containerRef.current) {
        const style = window.getComputedStyle(containerRef.current)
        const fontValue = style.fontSize
        if (fontValue) {
          const parsed = parseFloat(fontValue)
          if (!isNaN(parsed) && parsed > 0) {
            setComputedFontSize(parsed)
            fontSizeSet = true
          }
        }
      }
      
      if (!fontSizeSet) {
        setComputedFontSize(parseFontSize(fontSize))
      }
    }

    const updateContainerWidth = () => {
      if (containerRef.current) {
        if (fullScreen) {
          setContainerWidth(window.innerWidth)
        } else if (fullWidth) {
          setContainerWidth(containerRef.current.offsetWidth)
        }
      }
    }

    updateFontSize()
    updateContainerWidth()
    
    const handleResize = () => {
      updateFontSize()
      updateContainerWidth()
    }
    
    window.addEventListener('resize', handleResize)
    
    const mediaQueries = [
      window.matchMedia('(-webkit-min-device-pixel-ratio: 1.5)'),
      window.matchMedia('(-webkit-min-device-pixel-ratio: 2)'),
      window.matchMedia('(-webkit-min-device-pixel-ratio: 2.5)'),
      window.matchMedia('(-webkit-min-device-pixel-ratio: 3)'),
      window.matchMedia('(-webkit-min-device-pixel-ratio: 3.5)'),
      window.matchMedia('(-webkit-min-device-pixel-ratio: 4)'),
    ]
    
    const handleDPRChange = () => updateFontSize()
    
    mediaQueries.forEach(mq => {
      mq.addEventListener('change', handleDPRChange)
    })
    
    return () => {
      window.removeEventListener('resize', handleResize)
      mediaQueries.forEach(mq => {
        mq.removeEventListener('change', handleDPRChange)
      })
    }
  }, [fontSize, fullWidth, fullScreen])

  const measureText = useCallback((ctx: CanvasRenderingContext2D, dpr: number, containerW?: number) => {
    const actualFontSize = `${computedFontSize}px`
    ctx.font = `${actualFontSize} ${fontFamily}`
    ctx.textAlign = 'center'
    
    const padding = 10
    
    if (allowWrap && (fullScreen || fullWidth) && containerW) {
      const maxWidth = containerW * 0.9
      const lines: string[] = []
      const words = text.split(' ')
      let currentLine = ''
      
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word
        const metrics = ctx.measureText(testLine)
        
        if (metrics.width > maxWidth && currentLine) {
          lines.push(currentLine)
          currentLine = word
          if (lines.length >= 2) {
            currentLine = lines[1] + ' ' + word
            lines[1] = currentLine
            currentLine = ''
          }
        } else {
          currentLine = testLine
          if (lines.length >= 2) {
            lines[1] = currentLine
            currentLine = ''
          }
        }
      }
      if (currentLine && lines.length < 2) {
        lines.push(currentLine)
      }
      
      const effectiveLineSpacing = lineSpacing ?? computedFontSize * 0.1
      const totalHeight = computedFontSize * lines.length + effectiveLineSpacing * (lines.length - 1)
      
      const canvasWidth = Math.max(1, Math.ceil(containerW * dpr))
      const canvasHeight = Math.max(1, Math.ceil((totalHeight + padding * 2) * dpr))
      
      return {
        width: canvasWidth,
        height: canvasHeight,
        textOffsetX: canvasWidth / 2,
        textOffsetY: Math.ceil((padding + computedFontSize) * dpr),
        padding: padding * dpr,
        actualBoundingBoxLeft: containerW / 2,
        actualBoundingBoxRight: containerW / 2,
        actualBoundingBoxAscent: computedFontSize * 0.9,
        actualBoundingBoxDescent: computedFontSize * 0.3,
        lines,
        lineSpacing: effectiveLineSpacing,
        lineHeight: computedFontSize + effectiveLineSpacing,
      }
    }
    
    const metrics = ctx.measureText(text)
    
    const actualBoundingBoxLeft = metrics.actualBoundingBoxLeft || metrics.width / 2
    const actualBoundingBoxRight = metrics.actualBoundingBoxRight || metrics.width / 2
    const actualBoundingBoxAscent = metrics.actualBoundingBoxAscent || computedFontSize * 0.9
    const actualBoundingBoxDescent = metrics.actualBoundingBoxDescent || computedFontSize * 0.3
    
    const textWidth = actualBoundingBoxLeft + actualBoundingBoxRight
    const textHeight = actualBoundingBoxAscent + actualBoundingBoxDescent
    
    const canvasWidth = (fullScreen || fullWidth) && containerW 
      ? Math.max(1, Math.ceil(containerW * dpr))
      : Math.max(1, Math.ceil((textWidth + padding * 2) * dpr))
    const canvasHeight = Math.max(1, Math.ceil((textHeight + padding * 2) * dpr))
    
    return {
      width: canvasWidth,
      height: canvasHeight,
      textOffsetX: canvasWidth / 2,
      textOffsetY: Math.ceil((padding + actualBoundingBoxAscent) * dpr),
      padding: padding * dpr,
      actualBoundingBoxLeft,
      actualBoundingBoxRight,
      actualBoundingBoxAscent,
      actualBoundingBoxDescent
    }
  }, [text, computedFontSize, fontFamily, fullWidth, fullScreen, allowWrap, lineSpacing])

  const getGradientOpacity = useCallback((normalizedY: number): number => {
    if (!overlayGradient || overlayGradient.length === 0) {
      return overlayOpacity
    }
    
    const sortedStops = [...overlayGradient].sort((a, b) => a.position - b.position)
    
    if (normalizedY <= sortedStops[0].position) {
      return sortedStops[0].opacity
    }
    
    if (normalizedY >= sortedStops[sortedStops.length - 1].position) {
      return sortedStops[sortedStops.length - 1].opacity
    }
    
    for (let i = 0; i < sortedStops.length - 1; i++) {
      const current = sortedStops[i]
      const next = sortedStops[i + 1]
      
      if (normalizedY >= current.position && normalizedY <= next.position) {
        const t = (normalizedY - current.position) / (next.position - current.position)
        return current.opacity + t * (next.opacity - current.opacity)
      }
    }
    
    return overlayOpacity
  }, [overlayGradient, overlayOpacity])

  const renderPixelComplementary = useCallback((targetCanvas: HTMLCanvasElement | null = null) => {
    const canvas = targetCanvas || (activeCanvas === 'A' ? canvasRefA.current : canvasRefB.current)
    const container = containerRef.current
    if (!canvas || !container || !mediaElement) {
      setIsReady(false)
      return
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    
    const currentContainerWidth = (fullScreen || fullWidth) 
      ? (containerWidth > 0 ? containerWidth : (fullScreen ? window.innerWidth : (containerRef.current?.offsetWidth || 0)))
      : undefined
    const measurements = measureText(ctx, dpr, currentContainerWidth)
    const { width, height, textOffsetX, textOffsetY } = measurements
    
    lastMeasurementsRef.current = { textOffsetX, textOffsetY }
    
    if (width <= 0 || height <= 0) return

    const canvasWidth = Math.max(1, Math.floor(width))
    const canvasHeight = Math.max(1, Math.floor(height))

    const sizeChanged = 
      lastCanvasSizeRef.current.width !== canvasWidth ||
      lastCanvasSizeRef.current.height !== canvasHeight

    if (sizeChanged) {
      canvas.width = canvasWidth
      canvas.height = canvasHeight
      canvas.style.width = `${width / dpr}px`
      canvas.style.height = `${height / dpr}px`
      lastCanvasSizeRef.current = { width: canvasWidth, height: canvasHeight }
      setTextDimensions({ width: width / dpr, height: height / dpr })
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight)

    const actualFontSize = `${computedFontSize}px`
    ctx.font = `${actualFontSize} ${fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = 'white'
    
    if (measurements.lines && measurements.lines.length > 0) {
      const lineHeight = measurements.lineHeight || computedFontSize * 1.08
      
      measurements.lines.forEach((line, index) => {
        const y = textOffsetY + index * lineHeight * dpr
        ctx.fillText(line, textOffsetX, y)
      })
    } else {
      ctx.fillText(text, textOffsetX, textOffsetY)
    }

    let textImageData: ImageData
    try {
      textImageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight)
    } catch (e) {
      console.warn('Failed to get text image data:', e)
      return
    }
    const textPixels = textImageData.data

    const mediaRect = mediaElement.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    
    const mediaCanvasWidth = Math.max(1, Math.floor(mediaRect.width * dpr))
    const mediaCanvasHeight = Math.max(1, Math.floor(mediaRect.height * dpr))
    
    const mediaCanvas = document.createElement('canvas')
    mediaCanvas.width = mediaCanvasWidth
    mediaCanvas.height = mediaCanvasHeight
    
    const mediaCtx = mediaCanvas.getContext('2d', { willReadFrequently: true })
    if (!mediaCtx) return

    try {
      if (mediaType === 'video' && 'currentTime' in mediaElement) {
        mediaCtx.drawImage(mediaElement as HTMLVideoElement, 0, 0, mediaCanvasWidth, mediaCanvasHeight)
      } else if ('naturalWidth' in mediaElement) {
        mediaCtx.drawImage(mediaElement as HTMLImageElement, 0, 0, mediaCanvasWidth, mediaCanvasHeight)
      }
    } catch (e) {
      console.warn('Failed to draw media:', e)
      return
    }

    const containerLeftInMedia = containerRect.left - mediaRect.left
    const containerTopInMedia = containerRect.top - mediaRect.top

    const textWidthLogical = measurements.actualBoundingBoxLeft + measurements.actualBoundingBoxRight
    const textHeightLogical = measurements.actualBoundingBoxAscent + measurements.actualBoundingBoxDescent

    const textCenterXLogical = containerLeftInMedia + measurements.textOffsetX / dpr
    const textCenterYLogical = containerTopInMedia + measurements.textOffsetY / dpr

    const textLeftLogical = textCenterXLogical - measurements.actualBoundingBoxLeft
    const textTopLogical = textCenterYLogical - measurements.actualBoundingBoxAscent

    const textLeftInMediaCanvas = Math.round(textLeftLogical * dpr)
    const textTopInMediaCanvas = Math.round(textTopLogical * dpr)
    const textWidthInMediaCanvas = Math.ceil(textWidthLogical * dpr)
    const textHeightInMediaCanvas = Math.ceil(textHeightLogical * dpr)

    const clampedTextLeftInMedia = Math.max(0, Math.min(textLeftInMediaCanvas, mediaCanvasWidth - 1))
    const clampedTextTopInMedia = Math.max(0, Math.min(textTopInMediaCanvas, mediaCanvasHeight - 1))

    const textSampleWidth = Math.max(1, Math.min(textWidthInMediaCanvas, mediaCanvasWidth - clampedTextLeftInMedia))
    const textSampleHeight = Math.max(1, Math.min(textHeightInMediaCanvas, mediaCanvasHeight - clampedTextTopInMedia))

    let imgImageData: ImageData
    try {
      imgImageData = mediaCtx.getImageData(
        clampedTextLeftInMedia,
        clampedTextTopInMedia,
        textSampleWidth,
        textSampleHeight
      )
    } catch (e) {
      console.warn('Failed to get media data:', e)
      return
    }
    const imgPixels = imgImageData.data

    const textLeftInCanvas = measurements.textOffsetX - measurements.actualBoundingBoxLeft * dpr
    const textTopInCanvas = measurements.textOffsetY - measurements.actualBoundingBoxAscent * dpr

    const offsetXBetweenCanvases = textLeftInMediaCanvas - clampedTextLeftInMedia
    const offsetYBetweenCanvases = textTopInMediaCanvas - clampedTextTopInMedia

    for (let y = 0; y < canvasHeight; y++) {
      for (let x = 0; x < canvasWidth; x++) {
        const textIndex = (y * canvasWidth + x) * 4
        const alpha = textPixels[textIndex + 3]
        
        if (alpha > 10) {
          const sampleX = Math.floor(x - textLeftInCanvas + offsetXBetweenCanvases)
          const sampleY = Math.floor(y - textTopInCanvas + offsetYBetweenCanvases)
          
          if (sampleX >= 0 && sampleX < textSampleWidth && sampleY >= 0 && sampleY < textSampleHeight) {
            const imgIndex = (sampleY * textSampleWidth + sampleX) * 4
            const r = imgPixels[imgIndex]
            const g = imgPixels[imgIndex + 1]
            const b = imgPixels[imgIndex + 2]
            
            const normalizedY = y / canvasHeight
            const effectiveOpacity = getGradientOpacity(normalizedY)
            
            const effectiveR = r * (1 - effectiveOpacity) + overlayColor.r * effectiveOpacity
            const effectiveG = g * (1 - effectiveOpacity) + overlayColor.g * effectiveOpacity
            const effectiveB = b * (1 - effectiveOpacity) + overlayColor.b * effectiveOpacity
            
            textPixels[textIndex] = Math.round(255 - effectiveR)
            textPixels[textIndex + 1] = Math.round(255 - effectiveG)
            textPixels[textIndex + 2] = Math.round(255 - effectiveB)
            textPixels[textIndex + 3] = alpha
          } else {
            const normalizedY = y / canvasHeight
            const effectiveOpacity = getGradientOpacity(normalizedY)
            
            const defaultR = 255 * (1 - effectiveOpacity) + overlayColor.r * effectiveOpacity
            const defaultG = 255 * (1 - effectiveOpacity) + overlayColor.g * effectiveOpacity
            const defaultB = 255 * (1 - effectiveOpacity) + overlayColor.b * effectiveOpacity
            
            textPixels[textIndex] = Math.round(255 - defaultR)
            textPixels[textIndex + 1] = Math.round(255 - defaultG)
            textPixels[textIndex + 2] = Math.round(255 - defaultB)
            textPixels[textIndex + 3] = alpha
          }
        } else {
          textPixels[textIndex + 3] = 0
        }
      }
    }

    ctx.putImageData(textImageData, 0, 0)
    setIsReady(true)
  }, [mediaElement, mediaType, text, computedFontSize, fontFamily, measureText, activeCanvas, getGradientOpacity, overlayColor, fullWidth, fullScreen, containerWidth])

  const renderToCanvas = useCallback((canvasRef: React.RefObject<HTMLCanvasElement | null>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    renderPixelComplementary(canvas)
  }, [renderPixelComplementary])

  useEffect(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const dpr = window.devicePixelRatio || 1
      const initialContainerWidth = (fullScreen || fullWidth) 
        ? (fullScreen ? window.innerWidth : (containerRef.current?.offsetWidth || 0))
        : undefined
      const { width, height } = measureText(ctx, dpr, initialContainerWidth)
      setTextDimensions({ width: width / dpr, height: height / dpr })
    }
  }, [measureText, fullScreen, fullWidth])

  useEffect(() => {
    if (!mediaElement) {
      setIsReady(false)
      return
    }

    const mediaChanged = prevMediaElementRef.current !== mediaElement
    prevMediaElementRef.current = mediaElement

    if (mediaChanged && isReady) {
      const inactiveCanvasRef = activeCanvas === 'A' ? canvasRefB : canvasRefA
      const inactiveCanvas = inactiveCanvasRef.current
      
      if (inactiveCanvas) {
        const ctx = inactiveCanvas.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          const dpr = window.devicePixelRatio || 1
          const currentContainerWidth = (fullScreen || fullWidth) 
            ? (containerWidth > 0 ? containerWidth : (fullScreen ? window.innerWidth : (containerRef.current?.offsetWidth || 0)))
            : undefined
          const measurements = measureText(ctx, dpr, currentContainerWidth)
          const { width, height } = measurements
          
          if (width > 0 && height > 0) {
            const canvasWidth = Math.max(1, Math.floor(width))
            const canvasHeight = Math.max(1, Math.floor(height))
            
            inactiveCanvas.width = canvasWidth
            inactiveCanvas.height = canvasHeight
            inactiveCanvas.style.width = `${width / dpr}px`
            inactiveCanvas.style.height = `${height / dpr}px`
          }
        }
        
        renderPixelComplementary(inactiveCanvas)
        
        // Start CSS transition immediately, no delay
        // The canvas opacity transition (300ms) handles the visual crossfade
        setActiveCanvas(prev => prev === 'A' ? 'B' : 'A')
      }
    } else {
      const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
      renderToCanvas(canvasToRender)
    }

    if (mediaType === 'image' && 'complete' in mediaElement) {
      const img = mediaElement as HTMLImageElement
      
      const handleLoad = () => {
        if (mediaChanged && isReady) {
          const inactiveCanvasRef = activeCanvas === 'A' ? canvasRefB : canvasRefA
          renderToCanvas(inactiveCanvasRef)
        } else {
          const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
          renderToCanvas(canvasToRender)
        }
      }
      
      if (img.complete && img.naturalWidth > 0 && !mediaChanged) {
        renderToCanvas(activeCanvas === 'A' ? canvasRefA : canvasRefB)
      }

      img.addEventListener('load', handleLoad)

      return () => {
        img.removeEventListener('load', handleLoad)
      }
    } else if (mediaType === 'video' && 'readyState' in mediaElement) {
      const video = mediaElement as HTMLVideoElement
      
      const handleLoadedData = () => {
        if (mediaChanged && isReady) {
          const inactiveCanvasRef = activeCanvas === 'A' ? canvasRefB : canvasRefA
          renderToCanvas(inactiveCanvasRef)
        } else {
          const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
          renderToCanvas(canvasToRender)
        }
      }
      
      if (video.readyState >= 2 && !mediaChanged) {
        renderToCanvas(activeCanvas === 'A' ? canvasRefA : canvasRefB)
      }

      video.addEventListener('loadeddata', handleLoadedData)

      return () => {
        video.removeEventListener('loadeddata', handleLoadedData)
      }
    }
    return undefined
  }, [mediaElement, mediaType, renderPixelComplementary, renderToCanvas, measureText, isReady, activeCanvas])

  useEffect(() => {
    if (!mediaElement) return

    if (mediaType === 'video' && 'requestVideoFrameCallback' in HTMLVideoElement.prototype) {
      const video = mediaElement as HTMLVideoElement
      
      const callback = () => {
        const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
        renderToCanvas(canvasToRender)
        rvfIdRef.current = video.requestVideoFrameCallback(callback)
      }
      
      rvfIdRef.current = video.requestVideoFrameCallback(callback)
      
      return () => {
        if (rvfIdRef.current !== null) {
          video.cancelVideoFrameCallback(rvfIdRef.current)
        }
      }
    } else {
      const animate = () => {
        const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
        renderToCanvas(canvasToRender)
        rafIdRef.current = requestAnimationFrame(animate)
      }
      
      rafIdRef.current = requestAnimationFrame(animate)
      
      return () => {
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current)
        }
      }
    }
  }, [mediaElement, mediaType, renderToCanvas])

  useEffect(() => {
    const handleResize = () => {
      lastCanvasSizeRef.current = { width: 0, height: 0 }
      const canvasToRender = activeCanvasRef.current === 'A' ? canvasRefA : canvasRefB
      renderToCanvas(canvasToRender)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [renderToCanvas])

  useEffect(() => {
    return () => {
      if (transitionTimeoutRef.current) {
        clearTimeout(transitionTimeoutRef.current)
      }
    }
  }, [])

  const TagName = as

  return (
    <div 
      ref={containerRef} 
      className={`relative ${className}`}
      style={{ 
        width: fullScreen ? '100vw' : (fullWidth ? '100%' : (textDimensions.width > 0 ? `${textDimensions.width}px` : 'auto')),
        height: textDimensions.height > 0 ? `${textDimensions.height}px` : 'auto',
        fontSize: fontSize,
        transition: 'font-size 0.3s ease-out, width 0.3s ease-out, height 0.3s ease-out',
      }}
    >
      <canvas
        ref={canvasRefA}
        style={{
          position: 'absolute',
          top: 0,
          left: fullScreen ? '50%' : (fullWidth ? '50%' : 0),
          transform: fullScreen ? 'translateX(-50%)' : (fullWidth ? 'translateX(-50%)' : 'none'),
          display: 'block',
          visibility: isReady ? 'visible' : 'hidden',
          opacity: activeCanvas === 'A' ? 1 : 0,
          transition: 'opacity 0.3s ease-out',
        }}
      />
      <canvas
        ref={canvasRefB}
        style={{
          position: 'absolute',
          top: 0,
          left: fullScreen ? '50%' : (fullWidth ? '50%' : 0),
          transform: fullScreen ? 'translateX(-50%)' : (fullWidth ? 'translateX(-50%)' : 'none'),
          display: 'block',
          visibility: isReady ? 'visible' : 'hidden',
          opacity: activeCanvas === 'B' ? 1 : 0,
          transition: 'opacity 0.3s ease-out',
        }}
      />
      <TagName
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          opacity: 0,
          pointerEvents: 'none',
          font: `${fontSize} ${fontFamily}`,
          whiteSpace: 'nowrap',
        }}
        aria-hidden="true"
      >
        {text}
      </TagName>
    </div>
  )
}
