'use client'

import { useState, useEffect } from 'react'

interface Star {
  id: number
  left: string
  top: string
  size: number
  colorIdx: number
  minOpacity: number
  maxOpacity: number
  twinkleDur: number
  twinkleDelay: number
  driftDur: number
  driftDelay: number
  xMove: number
  yMove: number
}

interface ParticleOverlayProps {
  count?: number
  minSize?: number
  maxSize?: number
  minOpacity?: number
  maxOpacity?: number
}

const STAR_RGB = [
  '255,255,255',
  '255,240,215',
  '255,220,200',
  '245,205,220',
  '255,200,170',
]

function generateStars(count: number, opts: {
  minSize: number; maxSize: number; minOpacity: number; maxOpacity: number
}): Star[] {
  return Array.from({ length: count }, (_, i) => {
    const size = opts.minSize + Math.random() * Math.max(0.1, opts.maxSize - opts.minSize)
    return {
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size,
      colorIdx: Math.floor(Math.random() * STAR_RGB.length),
      minOpacity: Math.max(0.05, opts.minOpacity + Math.random() * 0.15),
      maxOpacity: Math.min(1, opts.maxOpacity * (0.7 + Math.random() * 0.3)),
      twinkleDur: 2.8 + Math.random() * 5.7,
      twinkleDelay: Math.random() * 5,
      driftDur: 22 + Math.random() * 36,
      driftDelay: Math.random() * 12,
      xMove: (Math.random() - 0.5) * 28,
      yMove: (Math.random() - 0.5) * 28,
    }
  })
}

export default function ParticleOverlay({
  count = 52,
  minSize = 1.2,
  maxSize = 3.6,
  minOpacity = 0.14,
  maxOpacity = 0.62,
}: ParticleOverlayProps) {
  const [stars, setStars] = useState<Star[]>([])
  useEffect(() => {
    setStars(generateStars(count, { minSize, maxSize, minOpacity, maxOpacity }))
  }, [count, minSize, maxSize, minOpacity, maxOpacity])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ mixBlendMode: 'screen' }}>
      {stars.map((s) => {
        const c = STAR_RGB[s.colorIdx % STAR_RGB.length]
        const hasGlow = s.size >= 2.0
        return (
          <div
            key={s.id}
            className="absolute rounded-full ws-star-spike"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              backgroundColor: `rgba(${c}, ${s.maxOpacity})`,
              '--star-color': `rgba(${c}, ${s.maxOpacity})`,
              '--star-size': `${s.size}px`,
              boxShadow: hasGlow ? `0 0 ${s.size * 2.5}px rgba(${c}, ${s.maxOpacity * 0.8})` : 'none',
              animation: `star-life ${s.twinkleDur}s ease-in-out ${s.twinkleDelay}s infinite, star-drift ${s.driftDur}s ease-in-out ${s.driftDelay}s infinite`,
              '--star-x': `${s.xMove}px`,
              '--star-y': `${s.yMove}px`,
              '--star-min': `${s.minOpacity}`,
              '--star-max': `${s.maxOpacity}`,
            } as React.CSSProperties}
          />
        )
      })}
      <style jsx>{`
        @keyframes star-life {
          0%, 100% {
            opacity: var(--star-min, 0.2);
            transform: scale(0.7);
          }
          50% {
            opacity: var(--star-max, 1);
            transform: scale(1.15);
          }
        }
        @keyframes star-drift {
          0%, 100% {
            translate: 0 0;
          }
          50% {
            translate: var(--star-x, 20px) var(--star-y, 20px);
          }
        }
      `}</style>
    </div>
  )
}