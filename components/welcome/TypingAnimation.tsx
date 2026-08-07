'use client'

import { useState, useEffect, forwardRef, useImperativeHandle, useRef } from 'react'
import { createPortal } from 'react-dom'
import { TYPING_SPEED } from '@/lib/constants'

interface TypingAnimationProps {
  text: string
  speed?: number
  className?: string
}

export interface TypingAnimationRef {
  getTextHeight: () => number
}

interface CursorSpark {
  id: number
  x: number
  y: number
  size: number
  color: string
  dx: number
  dy: number
  life: number
}

const SPARK_RGB = ['255,255,255', '255,240,215', '255,220,200', '245,205,220', '255,200,170']
const MAX_SPARKS = 110

const TypingAnimation = forwardRef<TypingAnimationRef, TypingAnimationProps>(
  function TypingAnimation({ text, speed = TYPING_SPEED, className = '' }, ref) {
    const [displayedText, setDisplayedText] = useState('')
    const [isComplete, setIsComplete] = useState(false)
    const [currentIndex, setCurrentIndex] = useState(0)
    const containerRef = useRef<HTMLDivElement>(null)
    const cursorRef = useRef<HTMLSpanElement>(null)
    const [sparks, setSparks] = useState<CursorSpark[]>([])
    const sparkIdRef = useRef(0)
    const [mounted, setMounted] = useState(false)

    useImperativeHandle(ref, () => ({
      getTextHeight: () => {
        if (containerRef.current) return containerRef.current.scrollHeight
        return 0
      },
    }))

    useEffect(() => { setMounted(true) }, [])

    useEffect(() => {
      if (currentIndex >= text.length) { setIsComplete(true); return }
      const timer = setTimeout(() => {
        setDisplayedText((prev) => prev + text[currentIndex])
        setCurrentIndex((prev) => prev + 1)
      }, speed)
      return () => clearTimeout(timer)
    }, [currentIndex, text, speed])

    useEffect(() => {
      if (isComplete) return
      if (typeof window === 'undefined') return
      let alive = true
      const emit = () => {
        const cur = cursorRef.current
        if (!cur || !alive) return
        if (document.visibilityState === 'hidden') return
        const r = cur.getBoundingClientRect()
        if (r.width === 0 && r.height === 0) return
        const x = r.left + r.width / 2
        const y = r.top + r.height / 2
        const id = sparkIdRef.current++
        const size = 1.6 + Math.random() * 3.4
        const color = SPARK_RGB[Math.floor(Math.random() * SPARK_RGB.length)]
        const angle = Math.random() * Math.PI * 2
        const distance = 5 + Math.random() * 30
        const life = 700 + Math.random() * 850
        setSparks((prev) => {
          const next = [...prev, { id, x, y, size, color, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance, life }]
          return next.length > MAX_SPARKS ? next.slice(next.length - MAX_SPARKS) : next
        })
        window.setTimeout(() => { if (!alive) return; setSparks((prev) => prev.filter((s) => s.id !== id)) }, life + 60)
      }
      const iv = window.setInterval(emit, 65)
      return () => { alive = false; window.clearInterval(iv) }
    }, [isComplete])

    const sparkLayer = (
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[36]" style={{ mixBlendMode: 'screen' }}>
        {sparks.map((s) => (
          <span
            key={s.id}
            className="absolute rounded-full ws-star-spike"
            style={{
              left: s.x,
              top: s.y,
              width: s.size,
              height: s.size,
              marginLeft: -s.size / 2,
              marginTop: -s.size / 2,
              backgroundColor: `rgba(${s.color}, 1)`,
            boxShadow: `0 0 ${s.size * 2.8}px rgba(${s.color}, 0.9)`,
            '--star-color': `rgba(${s.color}, 0.95)`,
            '--star-size': `${s.size}px`,
              '--spark-dx': `${s.dx}px`,
              '--spark-dy': `${s.dy}px`,
              animation: `cursor-spark ${s.life}ms ease-out forwards`,
            } as React.CSSProperties}
          />
        ))}
        <style jsx>{`
          @keyframes cursor-spark {
            0% { opacity: 1; transform: translate(0, 0) scale(1); }
            100% { opacity: 0; transform: translate(var(--spark-dx, 0), var(--spark-dy, 0)) scale(0.15); }
          }
        `}</style>
      </div>
    )

    return (
      <div ref={containerRef} className={`font-dancing leading-tight ${className}`} style={{ fontSize: 'var(--font-size-welcome)', lineHeight: 'var(--font-size-welcome-line-height)' }}>
        <div className="bg-transparent rounded-xl w-full relative">
          <div className="font-ziqumiaowu text-gray-800 dark:text-gray-200 whitespace-pre-line drop-shadow-sm invisible">{text}</div>
          <div className="font-ziqumiaowu text-gray-800 dark:text-gray-200 whitespace-pre-line drop-shadow-sm absolute inset-0">
            {displayedText}
            {!isComplete && (
              <span ref={cursorRef} className="inline-block w-[2px] h-3.5 sm:h-4 ml-0.5 bg-gray-400/40 dark:bg-gray-400/40 animate-blink align-baseline" style={{ opacity: 0.7 }} />
            )}
          </div>
        </div>
        {mounted && sparks.length > 0 && createPortal(sparkLayer, document.body)}
      </div>
    )
  }
)

export default TypingAnimation