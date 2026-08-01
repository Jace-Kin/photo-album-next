import { NextRequest, NextResponse } from 'next/server'
import { verifyCredentials } from '@/lib/auth'
import { createSessionToken } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { username, password } = body
    
    if (!username || !password) {
      return NextResponse.json({ error: '用户名和密码不能为空' }, { status: 400 })
    }
    
    const isValid = await verifyCredentials(username, password)
    
    if (!isValid) {
      return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 })
    }
    
    // 无状态 HMAC 签名的会话令牌;服务端按 SESSION_SECRET 验签,不再用裸 uuid。
    const token = createSessionToken()
    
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
