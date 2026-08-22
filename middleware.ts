import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'

// 统一鉴权中间件:对写操作(POST/PUT/DELETE/PATCH)集中做前置校验,
// 防止新增 API 路由漏挂 isAuthenticated。语义与各 route handler 内 isAuthenticated 一致:
// 本机/内网直连放行(x-forwarded-for 无 => 直连),公网/隧道来源要求有效 admin_token。
// route handler 内仍保留各自 isAuthenticated 作为纵深防御,中间件是集中兜底。
// 只读 GET/OPTIONS/HEAD 不拦截,保持分享链接与匿名浏览免登录。
// 用 nodejs runtime:session.ts 依赖 Node crypto(Edge 不可用)。

export const runtime = 'nodejs'

export function middleware(request: NextRequest) {
  const method = request.method.toUpperCase()
  // 只对写方法做鉴权;GET/OPTIONS/HEAD 放行(只读免登录,分享模式照常)。
  if (method !== 'POST' && method !== 'PUT' && method !== 'DELETE' && method !== 'PATCH') {
    return NextResponse.next()
  }
  const _auth = requireAdmin(request)
  if (_auth.ok) {
    return NextResponse.next()
  }
  return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
}

export const config = {
  // 只匹配需要鉴权的 API 写路由;静态资源、页面与登录入口不经过中间件。
  matcher: [
    '/api/photos/:path*',
    '/api/settings/:path*',
    '/api/tunnel/:path*',
    '/api/ai/:path*',
  ],
}
