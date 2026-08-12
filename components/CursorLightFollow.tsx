'use client'

import { useEffect, useRef } from 'react'
import { useMediaQuery } from '@/lib/hooks'

interface Spark {
  el: HTMLSpanElement
  born: number
  life: number
}

const SPARK_RGB = ['255,255,255', '255,240,215', '255,220,200', '245,205,220', '255,200,170']
const MAX_ALIVE = 380

// 全站鼠标星花拖尾:鼠标移动时沿路径喷出小亮点,鼠标按下/拖动时更密更亮。
// 仅在 (pointer: fine) 鼠标设备启用,触屏自动禁用;hydration-safe(SSR 与首帧渲染 null)。
// P2 优化:粒子改直接 DOM create/remove + CSS animation 驱动,不进 React state,
// 密集移动时零 reconcile(spansRef 计数 + DOM appendChild/removeChild,无 setState)。
export default function CursorLightFollow() {
  const enabled = useMediaQuery('(pointer: fine)')
  const containerRef = useRef<HTMLDivElement>(null)
  const sparksRef = useRef<Map<number, Spark>>(new Map())
  const idRef = useRef(0)
  const downRef = useRef(false)
  const lastSpawnRef = useRef(0)

  useEffect(() => {
    const sparks = sparksRef.current  // 整 effect 生命周期 ref.current 是同一 Map 引用(绝不 reassign),复制局部供 cleanup 用,消 exhaustive-deps 误报
    if (typeof window === 'undefined') return
    if (!window.matchMedia('(pointer: fine)').matches) return

    let alive = true
    const spawn = (x: number, y: number, intense: boolean) => {
      if (!alive) return
      const container = containerRef.current
      if (!container) return
      if (sparksRef.current.size >= MAX_ALIVE) return
      const id = idRef.current++
      const size = intense ? 4.5 + Math.random() * 6.5 : 2.8 + Math.random() * 6
      const color = SPARK_RGB[Math.floor(Math.random() * SPARK_RGB.length)]
      const angle = Math.random() * Math.PI * 2
      const distance = 10 + Math.random() * (intense ? 120 : 65)
      const life = 900 + Math.random() * 1100
      const sx = x + (Math.random() - 0.5) * 6
      const sy = y + (Math.random() - 0.5) * 6
      const el = document.createElement('span')
      el.className = 'absolute rounded-full ws-star-spike'
      el.style.left = sx + 'px'
      el.style.top = sy + 'px'
      el.style.width = size + 'px'
      el.style.height = size + 'px'
      el.style.marginLeft = -size / 2 + 'px'
      el.style.marginTop = -size / 2 + 'px'
      el.style.backgroundColor = `rgba(${color}, 1)`
      el.style.boxShadow = `0 0 ${size * 3}px rgba(${color}, 0.95)`
      el.style.setProperty('--spark-dx', `${Math.cos(angle) * distance}px`)
      el.style.setProperty('--spark-dy', `${Math.sin(angle) * distance}px`)
      el.style.animation = `spark-fly ${life}ms ease-out forwards`
      container.appendChild(el)
      sparksRef.current.set(id, { el, born: performance.now(), life })
      window.setTimeout(() => {
        if (!alive) return
        const entry = sparksRef.current.get(id)
        if (entry) {
          entry.el.remove()
          sparksRef.current.delete(id)
        }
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
      // 清理残留粒子
      for (const [, s] of sparks) s.el.remove()
      sparks.clear()
    }
  }, [])

  if (!enabled) return null

  return (
    <div ref={containerRef} aria-hidden className="pointer-events-none fixed inset-0 z-[35]" style={{ mixBlendMode: 'screen' }}>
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
