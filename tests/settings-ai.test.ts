import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/settings/ai/route'

describe('/api/settings/ai 鉴权前置', () => {
  it('公网来源未登录返回 401,不触 DB 写', async () => {
    const req = new NextRequest('https://public.example.com/api/settings/ai', {
      method: 'POST',
      headers: new Headers({ host: 'public.example.com' }),
      body: JSON.stringify({ enabled: true }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    expect(res.ok).toBe(false)
    const body = await res.json()
    expect(body.error).toContain('管理员')
  })

  it('本机来源放行,校验 enabled 后写库(非 401)', async () => {
    const req = new NextRequest('http://localhost:3000/api/settings/ai', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000' }),
      body: JSON.stringify({ enabled: false }),
    })
    const res = await POST(req)
    expect(res.status).not.toBe(401)
  })

  it('参数非布尔返回 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/settings/ai', {
      method: 'POST',
      headers: new Headers({ host: 'localhost:3000' }),
      body: JSON.stringify({ enabled: 'notabool' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })
})
