'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface PrefetchOptions {
  priority?: 'high' | 'low'
  onHover?: boolean
  onViewport?: boolean
}

export function usePrefetch() {
  const router = useRouter()
  const prefetched = useRef<Set<string>>(new Set())
  
  const prefetch = useCallback((href: string, options: PrefetchOptions = {}) => {
    if (prefetched.current.has(href)) return
    
    prefetched.current.add(href)
    router.prefetch(href)
  }, [router])
  
  return { prefetch }
}

interface PrefetchLinkProps {
  href: string
  children: React.ReactNode
  className?: string
  prefetchOnHover?: boolean
  prefetchOnViewport?: boolean
}

export function PrefetchLink({ 
  href, 
  children, 
  className,
  prefetchOnHover = true,
  prefetchOnViewport = false,
}: PrefetchLinkProps) {
  const linkRef = useRef<HTMLAnchorElement>(null)
  const { prefetch } = usePrefetch()
  const [hasPrefetched, setHasPrefetched] = useState(false)
  
  useEffect(() => {
    if (!prefetchOnViewport || !linkRef.current || hasPrefetched) return
    
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            prefetch(href)
            setHasPrefetched(true)
            observer.disconnect()
          }
        })
      },
      { rootMargin: '100px' }
    )
    
    observer.observe(linkRef.current)
    
    return () => observer.disconnect()
  }, [href, prefetch, prefetchOnViewport, hasPrefetched])
  
  const handleMouseEnter = useCallback(() => {
    if (prefetchOnHover && !hasPrefetched) {
      prefetch(href)
      setHasPrefetched(true)
    }
  }, [href, prefetch, prefetchOnHover, hasPrefetched])
  
  return (
    <Link
      ref={linkRef}
      href={href}
      className={className}
      onMouseEnter={handleMouseEnter}
    >
      {children}
    </Link>
  )
}

interface PrefetchOnMountProps {
  hrefs: string[]
}

export function PrefetchOnMount({ hrefs }: PrefetchOnMountProps) {
  const { prefetch } = usePrefetch()
  
  useEffect(() => {
    const timer = setTimeout(() => {
      hrefs.forEach(href => prefetch(href))
    }, 1000)
    
    return () => clearTimeout(timer)
  }, [hrefs, prefetch])
  
  return null
}

export function useViewportPrefetch() {
  const observerRef = useRef<IntersectionObserver | null>(null)
  const { prefetch } = usePrefetch()
  
  const observe = useCallback((element: HTMLElement | null, href: string) => {
    if (!element) return
    
    if (observerRef.current) {
      observerRef.current.disconnect()
    }
    
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            prefetch(href)
          }
        })
      },
      { rootMargin: '200px' }
    )
    
    observerRef.current.observe(element)
  }, [prefetch])
  
  useEffect(() => {
    return () => {
      observerRef.current?.disconnect()
    }
  }, [])
  
  return { observe }
}
