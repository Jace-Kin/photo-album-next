import { createHmac, randomBytes, timingSafeEqual } from 'crypto'

// 会话令牌:类 JWT 的无状态 HMAC 签名,签名密钥只留在服务端。
//   格式: base64url(payload).base64url(signature)
//   payload = { iat: number(ms), exp: number(ms) }
//   signature = HMAC-SHA256(payloadB64, secret)
// 服务端无状态校验:任何持有同一 secret 的进程都能验,不落库也不复用旧 uuid 方案;
// 多进程部署只需共享 SESSION_SECRET 即可。取代此前"cookie 仅判存在"的脆弱校验。

// 7 天有效期,与 login route 的 cookie maxAge 对齐。
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000
// 进程级密钥缓存:dev 用固定值(自用),生产无配置则启动时随机一次并钉住本进程,避免每请求重算。
let cachedSecret: string | null = null
let secretWarned = false

function getSecret(): string {
  if (cachedSecret) return cachedSecret
  const env = process.env.SESSION_SECRET
  if (env) {
    cachedSecret = env
    return env
  }
  if (process.env.NODE_ENV !== 'production') {
    cachedSecret = 'dev-session-secret-set-SESSION_SECRET-in-production'
    if (!secretWarned) {
      secretWarned = true
      console.warn('[session] SESSION_SECRET 未设置,dev 使用不安全默认值;生产请在 .env 配置 SESSION_SECRET。')
    }
    return cachedSecret
  }
  // 生产无配置:钉住一个进程内随机密钥。重启会让所有已登录失效(可接受的安全降级)。
  cachedSecret = randomBytes(32).toString('hex')
  if (!secretWarned) {
    secretWarned = true
    console.warn('[session] 生产未配置 SESSION_SECRET,已用进程内随机密钥({});建议配置 .env 的 SESSION_SECRET 以跨重启保持登录。', cachedSecret.slice(0, 8))
  }
  return cachedSecret
}

/** 从 cookie header 精确提取单个 cookie 的值(非 includes 子串判断)。 */
export function readCookie(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    const k = part.slice(0, eq).trim()
    if (k === name) {
      const v = part.slice(eq + 1).trim()
      return v || null
    }
  }
  return null
}

/** 签发一个新会话令牌(login 成功后调用)。 */

type SessionRole = 'admin' | 'visitor'
interface SessionPayload { iat: number; exp: number; role?: SessionRole }

// 角色化令牌:payload 含 role(admin/visitor);visitor 写操作被拒(见 lib/auth.requireAdmin)。
/** 签发带角色的会话令牌(login 成功后调用)。默认 admin,兼容无参调用。 */
export function createSessionToken(role: SessionRole = 'admin'): string {
  const iat = Date.now()
  const exp = iat + TOKEN_TTL_MS
  const payload: SessionPayload = { iat, exp, role }
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = createHmac('sha256', getSecret()).update(payloadB64).digest('base64url')
  return `${payloadB64}.${sig}`
}

/** 内部:验签 + 解析 payload,失败或过期返回 null。 */
function parseSessionToken(token: string | null | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null
  const dot = token.indexOf('.')
  if (dot <= 0 || dot >= token.length - 1) return null
  const payloadB64 = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expected = createHmac('sha256', getSecret()).update(payloadB64).digest()
  let given: Buffer
  // 签名/载荷格式非法一律视为未认证(token 无效是正常业务分支,无需日志)
  try { given = Buffer.from(sig, 'base64url') } catch { return null }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  let payload: SessionPayload
  try { payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) } catch { return null }
  if (typeof payload.exp !== 'number') return null
  if (Date.now() >= payload.exp) return null
  return payload
}

/** 校验会话令牌:验签 + 过期校验。返回 token 是否有效(任何角色)。 */
export function verifySessionToken(token: string | null | undefined): boolean {
  return parseSessionToken(token) !== null
}

/** 从 cookie header 提取角色:有效返回 'admin'|'visitor'。老 token 无 role 视为 admin(向后兼容)。 */
export function getSessionRole(cookieHeader: string): SessionRole | null {
  const payload = parseSessionToken(readCookie(cookieHeader, 'admin_token'))
  if (!payload) return null
  return payload.role ?? 'admin'
}

/** 共用:从请求的 cookie header 提取并校验 admin_token(任何角色有效)。 */
export function hasValidSession(cookieHeader: string): boolean {
  return verifySessionToken(readCookie(cookieHeader, 'admin_token'))
}
