import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'

// 统一鉴权中间件(Next 16 proxy 约定,替代已废弃的 middleware 文件名):
// 对写操作(POST/PUT/DELETE/PATCH)集中做前置校验,防止新增 API 路由漏挂 isAuthenticated。
// 语义与各 route handler 内 isAuthenticated 一致:本机/内网直连放行(x-forwarded-for 无 =>
// 直连),公网/隧道来源要求有效 admin_token。route handler 内仍保留各自 isAuthenticated
// 作为纵深防御,本文件是集中兜底。
// 只读 GET/OPTIONS/HEAD 不拦截,保持分享链接与匿名浏览免登录。
// Proxy 固定运行于 Node.js runtime(session.ts 依赖 Node crypto 可用),无需也无法声明 route segment config。

export function proxy(request: NextRequest) {
  const method = request.method.toUpperCase()
  // 只对写方法做鉴权;GET/OPTIONS/HEAD 放行(只读免登录,分享模式照常)。
  if (method !== 'POST' && method !== 'PUT' && method !== 'DELETE' && method !== 'PATCH') {
    return NextResponse.next()
  }
  // /api/listen1 是音乐平台白名单代理(GET/POST 都开放给免登录的家庭成员),
  // 目标域名已在 route 内严格白名单化,不在此拦截。
  const exempt = ['/api/listen1']
  if (exempt.some((p) => request.nextUrl.pathname === p || request.nextUrl.pathname.startsWith(p + '/'))) {
    return NextResponse.next()
  }
  const _auth = requireAdmin(request)
  if (_auth.ok) {
    return NextResponse.next()
  }
  return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
}

export const config = {
  // 覆盖全部 /api 写路由,默认拦截、显式豁免(listen1);静态资源与页面不经过此文件。
  matcher: ['/api/:path*'],
}
