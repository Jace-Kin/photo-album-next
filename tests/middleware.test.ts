import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { proxy } from '@/proxy'
import { createSessionToken } from '@/lib/session'

const mk = (url: string, method: string, host: string) =>
  new NextRequest(url, { method, headers: new Headers({ host }) })

describe('proxy 统一鉴权层', () => {
  it('GET 公网来源放行(只读免登录,保分享)', () => {
    const res = proxy(mk('https://public.example.com/api/photos', 'GET', 'public.example.com'))
    expect(res.ok).toBe(true)
  })

  it('POST 本机来源放行(内网自用免登录)', () => {
    const res = proxy(mk('http://localhost:3000/api/photos', 'POST', 'localhost:3000'))
    expect(res.ok).toBe(true)
  })

  it('POST 公网来源无 token 拒绝(401)', () => {
    const res = proxy(mk('https://public.example.com/api/photos', 'POST', 'public.example.com'))
    expect(res.status).toBe(401)
  })

  it('POST 公网来源打 music-data 同样拒绝(matcher 反转后全覆盖)', () => {
    const res = proxy(mk('https://public.example.com/api/music-data', 'DELETE', 'public.example.com'))
    expect(res.status).toBe(401)
  })

  it('隧道来源(带 xff 公网 IP)即使伪造 Host: localhost 也拒绝', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '1.2.3.4' }),
    })
    expect(proxy(req).status).toBe(401)
  })

  it('公网直连伪造 xff=127.0.0.1 但 Host 为公网域名 -> 拒绝(P0 收尾加固)', () => {
    const req = new NextRequest('https://public.example.com/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'public.example.com', 'x-forwarded-for': '127.0.0.1' }),
    })
    expect(proxy(req).status).toBe(401)
  })

  it('内部代理注入 xff=127.0.0.1(host localhost)仍放行(Next start 本机自访)', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '127.0.0.1' }),
    })
    expect(proxy(req).ok).toBe(true)
  })

  it('内部代理注入 xff=::1 仍放行(IPv6 本机)', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '::1' }),
    })
    expect(proxy(req).ok).toBe(true)
  })

  it('内网私网经代理 xff=192.168.1.5(host 本地)仍放行', () => {
    const req = new NextRequest('http://localhost:3000/api/photos', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000', 'x-forwarded-for': '192.168.1.5' }),
    })
    expect(proxy(req).ok).toBe(true)
  })

  it('listen1 白名单代理豁免鉴权(免登录家庭成员可用)', () => {
    const res = proxy(
      mk(
        'https://public.example.com/api/listen1?url=https%3A%2F%2Fmusic.163.com%2Fapi%2Fx',
        'POST',
        'public.example.com',
      ),
    )
    // 豁免后穿过 proxy 层;此处 mock 环境无真实上游,只要不是 401/403 即视为已豁免
    expect([401, 403]).not.toContain(res.status)
  })
})
