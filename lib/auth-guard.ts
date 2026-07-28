import { headers } from 'next/headers'

// server action 鉴权:只在 server-side code path 调用。
// - 开发环境(NODE_ENV=development)直接放行,与 lib/share-mode.ts「localhost 非只读」
//   的既有设计语义对齐;你本机跑 `npm run dev` 时所有写操作都照常,不需登录。
// - 生产环境要求请求携带 admin_token cookie;未登录即拒绝所有写。
// share 模式下不暴露任何写入口,因此不必为 share 留例外。
export async function requireAdminOrThrow(actionName: string): Promise<void> {
  if (process.env.NODE_ENV === 'development') return
  const h = await headers()
  const cookieHeader = h.get('cookie') || ''
  if (!cookieHeader.includes('admin_token=')) {
    const msg = `[${actionName}] 需要管理员登录。请先登录。`
    // 抛错让上层 server action 统一 catch 并返回 { success: false, error }
    throw new Error(msg)
  }
}
