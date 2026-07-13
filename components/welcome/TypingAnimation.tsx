'use client'

import { useState, useEffect, forwardRef, useImperativeHandle, useRef } from 'react'
import { TYPING_SPEED } from '@/lib/constants'

interface TypingAnimationProps {
  text: string
  speed?: number
  className?: string
}

export interface TypingAnimationRef {
  getTextHeight: () => number
}

const TypingAnimation = forwardRef<TypingAnimationRef, TypingAnimationProps>(
  function TypingAnimation({ text, speed = TYPING_SPEED, className = '' }, ref) {
    const [displayedText, setDisplayedText] = useState('')
    const [isComplete, setIsComplete] = useState(false)
    const [currentIndex, setCurrentIndex] = useState(0)
    const containerRef = useRef<HTMLDivElement>(null)

    useImperativeHandle(ref, () => ({
      getTextHeight: () => {
        if (containerRef.current) {
          return containerRef.current.scrollHeight
        }
        return 0
      }
    }))

    useEffect(() => {
      if (currentIndex >= text.length) {
        setIsComplete(true)
        return
      }

      const timer = setTimeout(() => {
        setDisplayedText((prev) => prev + text[currentIndex])
        setCurrentIndex((prev) => prev + 1)
      }, speed)

      return () => clearTimeout(timer)
    }, [currentIndex, text, speed])

    return (
      <div 
        ref={containerRef}
        className={`font-dancing leading-tight ${className}`}
        style={{ 
          fontSize: 'var(--font-size-welcome)',
          lineHeight: 'var(--font-size-welcome-line-height)',
        }}
      >
        <div className="bg-transparent rounded-xl w-full relative">
          <div className="font-ziqumiaowu text-gray-800 dark:text-gray-200 whitespace-pre-line drop-shadow-sm invisible">
            {text}
          </div>
          <div className="font-ziqumiaowu text-gray-800 dark:text-gray-200 whitespace-pre-line drop-shadow-sm absolute inset-0">
            {displayedText}
            {!isComplete && (
              <span className="inline-block w-0.5 h-4 sm:h-5 bg-gray-800 dark:bg-gray-200 ml-0.5 animate-blink" />
            )}
          </div>
        </div>
      </div>
    )
  }
)

export default TypingAnimation
