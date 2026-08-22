import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST, PUT } from '@/app/api/tunnel/route'

const pub = (url: string, method: string, body?: unknown) =>
  new NextRequest('https://public.example.com' + url, {
    method,
    headers: body ? new Headers({ host: 'public.example.com', 'Content-Type': 'application/json' }) : new Headers({ host: 'public.example.com' }),
    body: body ? JSON.stringify(body) : undefined,
  })

describe('/api/tunnel 鉴权前置', () => {
  it('GET 公网无 token 返回 401,不泄露配置/状态', async () => {
    const res = await GET(pub('/api/tunnel?action=config', 'GET'))
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toContain('管理员')
  })

  it('POST 公网无 token 返回 401', async () => {
    const res = await POST(pub('/api/tunnel', 'POST', { action: 'start', tool: 'ngrok' }))
    expect(res.status).toBe(401)
  })

  it('PUT 公网无 token 返回 401', async () => {
    const res = await PUT(pub('/api/tunnel', 'PUT', { ngrok: {} }))
    expect(res.status).toBe(401)
  })

  it('GET 本机放行(进入业务返回成功体,不要求 token)', async () => {
    const local = new NextRequest('http://localhost:3000/api/tunnel?action=status', {
      method: 'GET',
      headers: new Headers({ host: 'localhost:3000' }),
    })
    const res = await GET(local)
    expect(res.status).not.toBe(401)
  })
})
