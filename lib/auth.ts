import { prisma } from '@/lib/db'
import { hasValidSession, getSessionRole } from '@/lib/session'
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'crypto'

// 本机/内网来源判定(服务端)。用于把"自用访问"与"公网/隧道分享"区分开:
// 本机/内网直连写操作放行、无需登录(对齐 lib/share-mode.ts「localhost 非只读」),
// 公网/隧道来源则要求有效 admin_token 会话令牌(HMAC 签名校验),堵住分享后被直接 POST 写接口的绕过。
// P0-1 修复:本机判定不再基于 attacker-controllable 的 Host 头(经隧道者可伪造 Host: localhost 绕过),
// 改判 x-forwarded-for —— 反向代理/隧道会注入该头(直连无此头);有该头即视为经代理、可能公网来源,
// 不再放行;无该头才是直连,此时 Host 头由 TCP 连接决定,外部无法伪造。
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

// 共用判定(route handler 传 request.headers,server action 传 headers())。route handler 与
// server action 复用同一套本机判定逻辑,避免两端判定漂移。x-forwarded-for 非空即视为经代理/隧道。
export function isLocalHeaders(hostHeader: string, xForwardedFor: string | null): boolean {
  const hostLocal = isLocalHostname(hostHeader)
  // 无 x-forwarded-for:直连,按 host 判本机/私网放行
  if (xForwardedFor === null) return hostLocal
  // 有 x-forwarded-for:经反向代理/隧道或 Next start 内部 Proxy 转发。
  // 取链中最右(最近一跳可信代理注入)的 IP 判本机:
  //   - Next start 内部代理对本机自访注入 127.0.0.1/::1 -> 仍放行(本机自用写操作)
  //   - ngrok/cloudflared 隧道注入真实公网访客 IP -> 拒(需 admin_token)
  // 加固(P0 收尾):最右 IP 为回环还不足以放行——公网直连 3000 的攻击者可伪造 xff=127.0.0.1。
  // 要求 Host 头同为本地/私网才认定"本机经内部代理自访";隧道场景 Host 是隧道域名,
  // 即便代理链注入了回环跳也拒。残余风险:攻击者可同时伪造两个头,彻底兜底靠防火墙不把 3000 暴露公网。
  const parts = xForwardedFor.split(',').map((s) => s.trim()).filter(Boolean)
  const last = parts[parts.length - 1]
  if (!last) return hostLocal
  return isLocalHostname(last) && hostLocal
}

export function isLocalOriginRequest(request: Request): boolean {
  return isLocalHeaders(request.headers.get('host') || '', request.headers.get('x-forwarded-for'))
}

// P0-3 修复:密码哈希从裸 SHA-256 无盐改为 PBKDF2-SHA256 + 随机 salt + 多轮。
// 新存储格式: pbkdf2$<iterations>$<saltHex>$<hashHex>
// 老存量格式: 纯 64 hex(裸 SHA-256,无盐)——verifyCredentials 仍兼容比对,登录成功后自动 rehash 升级。
const PBKDF2_ITERATIONS = 100_000
const PBKDF2_KEYLEN = 32 // 256 bit
const PBKDF2_DIGEST = 'sha256'
const LEGACY_SHA256_HEX_RE = /^[0-9a-f]{64}$/

/** 新格式哈希:PBKDF2 + 随机 16 字节 salt。每次哈希都生成新 salt,故同一密码 Hash 不同。 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derived = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST)
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${derived.toString('hex')}`
}

/** 旧格式哈希(仅用于兼容存量 adminHash):与原 hashPassword 输出一致,无盐裸 SHA-256 hex。 */
async function sha256LegacyHex(password: string): Promise<string> {
  const data = new TextEncoder().encode(password)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 恒定时间比较两个 hex 字符串(等长时;不等长直接 false,不泄露长度差)。 */
function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

/**
 * Verify admin credentials against database.
 * 支持新老两种密码哈希格式,老格式登录成功后透明 rehash 升级到 PBKDF2。
 */
export async function verifyCredentials(username: string, password: string): Promise<boolean> {
  try {
    const settings = await prisma.settings.findUnique({
      where: { id: 'default' },
    })
    
    if (!settings?.adminHash || !settings.adminUsername) return false
    // 用户名比对非恒定时间:用户名非秘密,且登录已有速率限制兜底。
    if (settings.adminUsername !== username) return false
    
    const stored = settings.adminHash
    if (stored.startsWith('pbkdf2$')) {
      // 新格式
      const parts = stored.split('$') // [ 'pbkdf2', iter, salt, hash ]
      if (parts.length !== 4) return false
      const iter = Number(parts[1])
      if (!Number.isInteger(iter) || iter <= 0) return false
      const derived = pbkdf2Sync(password, parts[2], iter, PBKDF2_KEYLEN, PBKDF2_DIGEST)
      return safeEqualHex(derived.toString('hex'), parts[3])
    }
    
    // 老格式:裸 SHA-256 hex(64 字符)
    if (LEGACY_SHA256_HEX_RE.test(stored)) {
      const inputHash = await sha256LegacyHex(password)
      const match = safeEqualHex(inputHash, stored)
      if (match) {
        // 透明升级:不阻塞登录响应,失败也不影响登录结果(仅安全增强)。
        const newHash = await hashPassword(password)
        await prisma.settings.update({
          where: { id: 'default' },
          data: { adminHash: newHash },
        }).catch(() => {
          // rehash 失败不影响本次登录,下次登录会再试升级
        })
      }
      return match
    }
    
    return false
  } catch {
    // 任何异常(库不可达/记录损坏)一律视为认证失败,不向调用方泄露原因
    return false
  }
}

/**
 * Initialize admin account with default credentials.
 * Call this once during setup. 始终生成新格式(PBKDF2)哈希。
 */
export async function initializeAdmin(username: string, password: string): Promise<void> {
  const hash = await hashPassword(password)
  
  await prisma.settings.upsert({
    where: { id: 'default' },
    update: {
      adminUsername: username,
      adminHash: hash,
    },
    create: {
      id: 'default',
      adminUsername: username,
      adminHash: hash,
    },
  })
}

/**
 * Check if request is authenticated
 */
export function isAuthenticated(request: Request): boolean {
  // 本机/内网直连来源(localhost、私网 IP)视为自用,写操作放行、无需登录。
  // 公网/隧道来源要求有效 admin_token 会话令牌(HMAC 签名校验,不只判 cookie 存在)。
  if (isLocalOriginRequest(request)) return true
  return hasValidSession(request.headers.get('cookie') || '')
}

// ─── 角色化鉴权:访问者 vs 管理员 ─────────────────────────────
// 访问者账号权限低于管理员:只读照常,但写操作 / 敏感只读(tunnel 配置含 authtoken)一律拒 403。
// 本机/内网直连视为自用,'local' 等同 admin 完整权限。

export type AuthRole = 'local' | 'admin' | 'visitor' | null

/** 从请求提取角色:本机直连='local';否则读 token payload 的 role(admin/visitor),无有效 token=null。 */
export function getAuthRole(request: Request): AuthRole {
  if (isLocalOriginRequest(request)) return 'local'
  return getSessionRole(request.headers.get('cookie') || '')
}

/**
 * 写操作 / 敏感只读鉴权:本机或 admin 放行;visitor 拒(403);无有效 token 拒(401)。
 * 供中间件与各 route handler 复用,替代此前对 visitor 不加区分的 isAuthenticated。
 */
export function requireAdmin(request: Request): { ok: true } | { ok: false; status: number; error: string } {
  const role = getAuthRole(request)
  if (role === 'local' || role === 'admin') return { ok: true }
  if (role === 'visitor') return { ok: false, status: 403, error: '访问者账号无编辑权限,请使用管理员账号登录' }
  return { ok: false, status: 401, error: '需要管理员登录' }
}

/** 读取已配置的用户名(admin/visitor),供 login 路由做用户名分派。未配置返回默认值。 */
export async function getAuthUsernames(): Promise<{ adminUsername: string; visitorUsername: string | null }> {
  try {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } })
    return {
      adminUsername: (settings as { adminUsername?: string } | null)?.adminUsername || 'admin',
      visitorUsername: (settings as { visitorUsername?: string | null } | null)?.visitorUsername ?? null,
    }
  } catch {
    return { adminUsername: 'admin', visitorUsername: null }
  }
}

/** Verify visitor credentials. 复用 admin 哈希格式(PBKDF2;兼容老 SHA-256,不自动 rehash)。 */
export async function verifyVisitorCredentials(username: string, password: string): Promise<boolean> {
  try {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } })
    if (!settings?.visitorHash || !settings.visitorUsername) return false
    if (settings.visitorUsername !== username) return false
    const stored = settings.visitorHash
    if (stored.startsWith('pbkdf2$')) {
      const parts = stored.split('$')
      if (parts.length !== 4) return false
      const iter = Number(parts[1])
      if (!Number.isInteger(iter) || iter <= 0) return false
      const derived = pbkdf2Sync(password, parts[2], iter, PBKDF2_KEYLEN, PBKDF2_DIGEST)
      return safeEqualHex(derived.toString('hex'), parts[3])
    }
    if (LEGACY_SHA256_HEX_RE.test(stored)) {
      const inputHash = await sha256LegacyHex(password)
      return safeEqualHex(inputHash, stored)
    }
    return false
  } catch {
    // 任何异常(库不可达/记录损坏)一律视为认证失败,不向调用方泄露原因
    return false
  }
}

/** Initialize visitor account. 始终新格式 PBKDF2。 */
export async function initializeVisitor(username: string, password: string): Promise<void> {
  const hash = await hashPassword(password)
  await prisma.settings.upsert({
    where: { id: 'default' },
    update: { visitorUsername: username, visitorHash: hash },
    create: { id: 'default', visitorUsername: username, visitorHash: hash },
  })
}
