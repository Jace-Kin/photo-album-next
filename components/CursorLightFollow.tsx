'use client'

import { useEffect, useRef, useState } from 'react'

interface Spark {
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
const MAX_ALIVE = 380

// 全站鼠标星花拖尾:鼠标移动时沿路径喷出小亮点,鼠标按下/拖动时更密更亮。
// 仅在 (pointer: fine) 鼠标设备启用,触屏自动禁用;hydration-safe(SSR 与首帧渲染 null)。
export default function CursorLightFollow() {
  const [enabled, setEnabled] = useState(false)
  const [sparks, setSparks] = useState<Spark[]>([])
  const idRef = useRef(0)
  const downRef = useRef(false)
  const lastSpawnRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    setEnabled(true)

    let alive = true
    const spawn = (x: number, y: number, intense: boolean) => {
      if (!alive) return
      const id = idRef.current++
      const size = intense ? 4.5 + Math.random() * 6.5 : 2.8 + Math.random() * 6
      const color = SPARK_RGB[Math.floor(Math.random() * SPARK_RGB.length)]
      const angle = Math.random() * Math.PI * 2
      const distance = 10 + Math.random() * (intense ? 120 : 65)
      const life = 900 + Math.random() * 1100
      const sx = x + (Math.random() - 0.5) * 6
      const sy = y + (Math.random() - 0.5) * 6
      setSparks((prev) => {
        const next = [...prev, { id, x: sx, y: sy, size, color, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance, life }]
        return next.length > MAX_ALIVE ? next.slice(next.length - MAX_ALIVE) : next
      })
      window.setTimeout(() => {
        if (!alive) return
        setSparks((prev) => prev.filter((s) => s.id !== id))
      }, life + 60)
    }

    const onMove = (e: MouseEvent) => {
      const now = performance.now()
      const intense = downRef.current
      const throttle = intense ? 6 : 12
      if (now - lastSpawnRef.current < throttle) return
      lastSpawnRef.current = now
      spawn(e.clientX, e.clientY, intense)
      if (intense) spawn(e.clientX + (Math.random() - 0.5) * 20, e.clientY + (Math.random() - 0.5) * 20, true)
    }
    const onDown = (e: MouseEvent) => {
      downRef.current = true
      for (let i = 0; i < 18; i++) spawn(e.clientX, e.clientY, true)
    }
    const onUp = () => { downRef.current = false }

    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mousedown', onDown, { passive: true })
    window.addEventListener('mouseup', onUp, { passive: true })
    return () => {
      alive = false
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  if (!enabled) return null

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[35]" style={{ mixBlendMode: 'screen' }}>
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
            boxShadow: `0 0 ${s.size * 3}px rgba(${s.color}, 0.95)`,
            '--star-color': `rgba(${s.color}, 0.95)`,
            '--star-size': `${s.size}px`,
            '--spark-dx': `${s.dx}px`,
            '--spark-dy': `${s.dy}px`,
            animation: `spark-fly ${s.life}ms ease-out forwards`,
          } as React.CSSProperties}
        />
      ))}
      <style jsx>{`
        @keyframes spark-fly {
          0% {
            opacity: 1;
            transform: translate(0, 0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(var(--spark-dx, 0), var(--spark-dy, 0)) scale(0.2);
          }
        }
      `}</style>
    </div>
  )
}