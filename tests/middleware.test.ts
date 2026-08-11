import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'

// 显式设 host header:NextRequest 构造不自动加 host,而 isAuthenticated 读 headers.get('host')。
const mk = (url: string, method: string, host: string) =>
  new NextRequest(url, { method, headers: new Headers({ host }) })

describe('middleware 统一鉴权层', () => {
  it('GET 公网来源放行(只读免登录,保分享)', () => {
    const res = middleware(mk('https://public.example.com/api/photos', 'GET', 'public.example.com'))
    expect(res.ok).toBe(true)
    expect(res.status).not.toBe(401)
  })

  it('POST 本机来源放行(内网自用免登录)', () => {
    const res = middleware(mk('http://localhost:3000/api/photos', 'POST', 'localhost:3000'))
    expect(res.ok).toBe(true)
    expect(res.status).not.toBe(401)
  })

  it('POST 公网来源无 token 拒绝(401)', () => {
    const res = middleware(mk('https://public.example.com/api/photos', 'POST', 'public.example.com'))
    expect(res.status).toBe(401)
    expect(res.ok).toBe(false)
  })

  it('PUT 公网来源无 token 拒绝(401)', () => {
    const res = middleware(mk('https://tunnel.ngrok.app/api/settings/welcome', 'PUT', 'tunnel.ngrok.app'))
    expect(res.status).toBe(401)
  })

  it('POST 内网私网来源放行', () => {
    const res = middleware(mk('http://192.168.1.20:3000/api/photos', 'POST', '192.168.1.20:3000'))
    expect(res.ok).toBe(true)
  })

  it('GET 内网放行', () => {
    const res = middleware(mk('http://10.0.0.5:3000/api/ai/status', 'GET', '10.0.0.5:3000'))
    expect(res.ok).toBe(true)
  })

  it('隧道来源(带 x-forwarded-for)即使伪造 Host: localhost 也拒绝', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '1.2.3.4' }),
    })
    const res = middleware(req)
    expect(res.status).toBe(401)
  })
})
