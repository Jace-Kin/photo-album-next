/**
 * Simple in-memory rate limiter
 * Note: For production, use Redis or a proper rate limiting library
 */

interface RateLimitEntry {
  count: number
  resetTime: number
}

const rateLimits = new Map<string, RateLimitEntry>()

const DEFAULT_WINDOW_MS = 60 * 1000 // 1 minute
const DEFAULT_MAX_REQUESTS = 60 // 60 requests per minute

export interface RateLimiterOptions {
  windowMs?: number
  maxRequests?: number
}

export function createRateLimiter(options: RateLimiterOptions = {}) {
  const { windowMs = DEFAULT_WINDOW_MS, maxRequests = DEFAULT_MAX_REQUESTS } = options
  
  return function rateLimiter(key: string): { allowed: boolean; remaining: number } {
    const now = Date.now()
    const entry = rateLimits.get(key)
    
    if (!entry || now > entry.resetTime) {
      rateLimits.set(key, {
        count: 1,
        resetTime: now + windowMs,
      })
      return { allowed: true, remaining: maxRequests - 1 }
    }
    
    if (entry.count >= maxRequests) {
      return { allowed: false, remaining: 0 }
    }
    
    entry.count++
    return { allowed: true, remaining: maxRequests - entry.count }
  }
}

// Pre-configured limiters
export const uploadLimiter = createRateLimiter({ windowMs: 60000, maxRequests: 10 }) // 10 uploads/min
export const aiLimiter = createRateLimiter({ windowMs: 60000, maxRequests: 20 }) // 20 AI requests/min
// P0-3 修复:登录失败爆破防护。同一 IP 15 分钟最多 10 次登录尝试(无论成功失败),
// 远低于在线爆破所需频率,内网自用正常登录不会触发。
export const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 10 })

/**
 * Clean up expired entries periodically
 */
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of rateLimits.entries()) {
    if (now > entry.resetTime) {
      rateLimits.delete(key)
    }
  }
}, 5 * 60 * 1000) // Every 5 minutes