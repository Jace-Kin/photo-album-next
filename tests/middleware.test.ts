import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'
import { createSessionToken } from '@/lib/session'

const mk = (url: string, method: string, host: string) =>
  new NextRequest(url, { method, headers: new Headers({ host }) })

describe('middleware 统一鉴权层', () => {
  it('GET 公网来源放行(只读免登录,保分享)', () => {
    const res = middleware(mk('https://public.example.com/api/photos', 'GET', 'public.example.com'))
    expect(res.ok).toBe(true)
  })

  it('POST 本机来源放行(内网自用免登录)', () => {
    const res = middleware(mk('http://localhost:3000/api/photos', 'POST', 'localhost:3000'))
    expect(res.ok).toBe(true)
  })

  it('POST 公网来源无 token 拒绝(401)', () => {
    const res = middleware(mk('https://public.example.com/api/photos', 'POST', 'public.example.com'))
    expect(res.status).toBe(401)
  })

  it('隧道来源(带 xff 公网 IP)即使伪造 Host: localhost 也拒绝', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '1.2.3.4' }),
    })
    expect(middleware(req).status).toBe(401)
  })

  it('内部代理注入 xff=127.0.0.1(host localhost)仍放行(Next start 本机自访)', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '127.0.0.1' }),
    })
    expect(middleware(req).ok).toBe(true)
  })

  it('内部代理注入 xff=::1 仍放行(IPv6 本机)', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '::1' }),
    })
    expect(middleware(req).ok).toBe(true)
  })

  it('内网私网经代理 xff=192.168.1.5 仍放行', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '192.168.1.5' }),
    })
    expect(middleware(req).ok).toBe(true)
  })
})
