import { prisma } from '@/lib/db'

/**
 * Hash password using SHA-256
 * Note: For production, use bcrypt or argon2
 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Verify admin credentials against database
 */
export async function verifyCredentials(username: string, password: string): Promise<boolean> {
  try {
    const settings = await prisma.settings.findUnique({
      where: { id: 'admin' },
    })
    
    if (!settings?.adminHash || !settings.adminUsername) return false
    
    const hash = await hashPassword(password)
    return settings.adminUsername === username && settings.adminHash === hash
  } catch {
    return false
  }
}

/**
 * Initialize admin account with default credentials
 * Call this once during setup
 */
export async function initializeAdmin(username: string, password: string): Promise<void> {
  const hash = await hashPassword(password)
  
  await prisma.settings.upsert({
    where: { id: 'admin' },
    update: {
      adminUsername: username,
      adminHash: hash,
    },
    create: {
      id: 'admin',
      adminUsername: username,
      adminHash: hash,
    },
  })
}

/**
 * Check if request is authenticated
 */
export function isAuthenticated(request: Request): boolean {
  // 开发环境直接放行(与 lib/share-mode.ts「localhost 非只读」语义一致),
  // 仅生产环境要求 admin_token cookie。
  if (process.env.NODE_ENV === 'development') return true
  const cookieHeader = request.headers.get('cookie') || ''
  return cookieHeader.includes('admin_token=')
}
