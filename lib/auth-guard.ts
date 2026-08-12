import { headers } from 'next/headers'
import { isLocalHeaders } from '@/lib/auth'
import { getSessionRole } from '@/lib/session'

// server action 鉴权:只在 server-side code path 调用。
// - 本机/内网来源(localhost、私网 IP)放行,与 lib/share-mode.ts「localhost 非只读」
//   语义对齐;你本机或局域网访问时所有写操作都照常,不需登录。
// - 公网/隧道来源要求有效 admin_token 且角色为 admin;visitor(访问者)账号登录后仅可浏览,
//   任何写操作一律拒(无编辑权)。未登录即拒绝所有写。不依赖 NODE_ENV,dev 下经隧道分享同样受保护。
// share 模式下不暴露任何写入口,因此不必为 share 留例外。
export async function requireAdminOrThrow(actionName: string): Promise<void> {
  const h = await headers()
  // 本机/内网直连视为自用放行;否则按 token 角色判定:admin 放行,visitor 拒(无编辑权),无 token 拒。
  if (isLocalHeaders(h.get('host') || '', h.get('x-forwarded-for'))) return
  const role = getSessionRole(h.get('cookie') || '')
  if (role === 'admin') return
  if (role === 'visitor') {
    throw new Error(`[${actionName}] 访问者账号无编辑权限,请使用管理员账号登录。`)
  }
  throw new Error(`[${actionName}] 需要管理员登录。请先登录。`)
}
