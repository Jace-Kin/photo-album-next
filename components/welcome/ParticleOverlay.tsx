'use client'

import { useState, useEffect } from 'react'

interface Particle {
  id: number
  left: string
  top: string
  size: number
  opacity: number
  duration: number
  delay: number
  xMove: number
  yMove: number
}

interface ParticleOverlayProps {
  count?: number
  minSize?: number
  maxSize?: number
  minOpacity?: number
  maxOpacity?: number
  minDuration?: number
  maxDuration?: number
}

function generateParticles(count: number, options: Required<Omit<ParticleOverlayProps, 'count'>>): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
    size: options.minSize + Math.random() * (options.maxSize - options.minSize),
    opacity: options.minOpacity + Math.random() * (options.maxOpacity - options.minOpacity),
    duration: options.minDuration + Math.random() * (options.maxDuration - options.minDuration),
    delay: Math.random() * options.maxDuration,
    xMove: (Math.random() - 0.5) * 100,
    yMove: (Math.random() - 0.5) * 100,
  }))
}

export default function ParticleOverlay({
  count = 20,
  minSize = 2,
  maxSize = 6,
  minOpacity = 0.1,
  maxOpacity = 0.3,
  minDuration = 20,
  maxDuration = 40,
}: ParticleOverlayProps) {
  // 粒子位置依赖 Math.random()，服务端与客户端各执行一次结果必然不一致，
  // 会触发 hydration mismatch。先以空数组渲染（SSR 与客户端首帧 hydration 一致），
  // 在客户端挂载后再生成随机粒子，避免服务端/客户端属性对不上。
  const [particles, setParticles] = useState<Particle[]>([])
  useEffect(() => {
    setParticles(generateParticles(count, { minSize, maxSize, minOpacity, maxOpacity, minDuration, maxDuration }))
  }, [count, minSize, maxSize, minOpacity, maxOpacity, minDuration, maxDuration])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute rounded-full bg-white"
          style={{
            left: particle.left,
            top: particle.top,
            width: particle.size,
            height: particle.size,
            opacity: particle.opacity,
            animation: `particle-float ${particle.duration}s ease-in-out ${particle.delay}s infinite`,
            '--x-move': `${particle.xMove}px`,
            '--y-move': `${particle.yMove}px`,
          } as React.CSSProperties}
        />
      ))}
      <style jsx>{`
        @keyframes particle-float {
          0%, 100% {
            transform: translate(0, 0);
            opacity: var(--particle-opacity, 0.2);
          }
          25% {
            transform: translate(var(--x-move, 20px), calc(var(--y-move, 20px) * 0.5));
          }
          50% {
            transform: translate(calc(var(--x-move, 20px) * 0.3), var(--y-move, 20px));
            opacity: calc(var(--particle-opacity, 0.2) * 1.5);
          }
          75% {
            transform: translate(calc(var(--x-move, 20px) * -0.5), calc(var(--y-move, 20px) * 0.3));
          }
        }
      `}</style>
    </div>
  )
}
