import { headers } from 'next/headers'
import { isLocalHeaders } from '@/lib/auth'
import { hasValidSession } from '@/lib/session'

// server action 鉴权:只在 server-side code path 调用。
// - 本机/内网来源(localhost、私网 IP)放行,与 lib/share-mode.ts「localhost 非只读」
//   语义对齐;你本机或局域网访问时所有写操作都照常,不需登录。
// - 公网/隧道来源(ngrok/cloudflared 等任意域名)要求请求携带有效 admin_token 会话令牌;
//   未登录即拒绝所有写。不再依赖 NODE_ENV,dev 下经隧道分享同样受保护。
// share 模式下不暴露任何写入口,因此不必为 share 留例外。
export async function requireAdminOrThrow(actionName: string): Promise<void> {
  const h = await headers()
  if (isLocalHeaders(h.get('host') || '', h.get('x-forwarded-for'))) return
  const cookieHeader = h.get('cookie') || ''
  if (!hasValidSession(cookieHeader)) {
    const msg = `[${actionName}] 需要管理员登录。请先登录。`
    // 抛错让上层 server action 统一 catch 并返回 { success: false, error }
    throw new Error(msg)
  }
}
