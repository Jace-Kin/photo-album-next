import { NextRequest, NextResponse } from 'next/server'
import { verifyCredentials, verifyVisitorCredentials, getAuthUsernames } from '@/lib/auth'
import { createSessionToken } from '@/lib/session'
import { loginLimiter } from '@/lib/rateLimiter'

export const dynamic = 'force-dynamic'

// 从请求头提取客户端 IP 作为限流 key。优先 x-forwarded-for(代理/隧道注入真实访客 IP);
// 直连无该头时退化为 x-real-ip 或 'unknown'(本机自用共享一个桶,正常登录不会触发)。
function getClientIp(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  const xri = request.headers.get('x-real-ip')
  if (xri) return xri.trim()
  return 'unknown'
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { username, password } = body
    const ip = getClientIp(request)
    const rl = loginLimiter(ip)
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: '登录尝试过于频繁,请稍后再试' },
        { status: 429, headers: { 'Retry-After': '900' } }
      )
    }
    if (!username || !password) {
      return NextResponse.json({ error: '用户名和密码不能为空' }, { status: 400 })
    }
    
    // 按用户名分派:admin 用户名走管理员验证,visitor 用户名走访问者验证(无编辑权)。
    const { adminUsername, visitorUsername } = await getAuthUsernames()
    let isValid = false
    let role: 'admin' | 'visitor' = 'admin'
    if (username === adminUsername) {
      isValid = await verifyCredentials(username, password)
      role = 'admin'
    } else if (visitorUsername && username === visitorUsername) {
      isValid = await verifyVisitorCredentials(username, password)
      role = 'visitor'
    }
    
    if (!isValid) {
      return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 })
    }
    
    // 无状态 HMAC 签名的会话令牌;服务端按 SESSION_SECRET 验签,不再用裸 uuid。
    const token = createSessionToken(role)
    
    const response = NextResponse.json({
      success: true,
    })
    response.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    })
    
    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({ error: '登录失败' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const response = NextResponse.json({ success: true })
  response.cookies.delete('admin_token')
  return response
}
