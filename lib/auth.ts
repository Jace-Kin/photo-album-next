import { prisma } from '@/lib/db'

// 本机/内网来源判定(服务端,基于 Host 头)。用于把"自用访问"与"公网/隧道分享"
// 区分开:本机/内网写操作放行、无需登录(对齐 lib/share-mode.ts「localhost 非只读」),
// 公网/隧道来源则要求 admin_token cookie,堵住分享后被直接 POST 写接口的绕过。
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1'])
const PRIVATE_IP_PATTERNS = [
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,
]

export function isLocalHostname(hostname: string): boolean {
  // 去端口,但 IPv6 字面量多冒号,不能用单次 split(':')[0](会把 ::1 截成空串)。
  let h = (hostname || '').toLowerCase()
  if (h.startsWith('[')) {
    const m = h.match(/^\[([^\]]+)\]/)
    if (m) h = m[1]
  } else if ((h.match(/:/g) || []).length <= 1) {
    h = h.split(':')[0] // host:port(单冒号) 或纯 host
  }
  // 多于一个冒号且非方括号形式 => 视作 IPv6 字面量,原样进入匹配
  if (LOCAL_HOSTS.has(h)) return true
  return PRIVATE_IP_PATTERNS.some((re) => re.test(h))
}

export function isLocalOriginRequest(request: Request): boolean {
  return isLocalHostname(request.headers.get('host') || '')
}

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
  // 本机/内网来源(localhost、私网 IP)视为自用,写操作放行、无需登录;
  // 公网/隧道来源(ngrok/cloudflared 等任意域名)要求请求携带 admin_token cookie。
  // 不再依赖 NODE_ENV:dev 下经隧道分享同样受保护。
  if (isLocalOriginRequest(request)) return true
  const cookieHeader = request.headers.get('cookie') || ''
  return cookieHeader.includes('admin_token=')
}
