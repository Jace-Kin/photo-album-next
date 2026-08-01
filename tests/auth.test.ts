import { describe, it, expect } from 'vitest'
import { hashPassword, isAuthenticated, isLocalHostname } from '@/lib/auth'
import { createSessionToken } from '@/lib/session'

describe('hashPassword', () => {
  it('should produce consistent hashes', async () => {
    const hash1 = await hashPassword('test-password')
    const hash2 = await hashPassword('test-password')
    expect(hash1).toBe(hash2)
  })

  it('should produce different hashes for different inputs', async () => {
    const hash1 = await hashPassword('password1')
    const hash2 = await hashPassword('password2')
    expect(hash1).not.toBe(hash2)
  })

  it('should produce a hex string', async () => {
    const hash = await hashPassword('test')
    expect(hash).toMatch(/^[0-9a-f]+$/)
  })
})


describe('isLocalHostname', () => {
  it('accepts localhost/loopback', () => {
    expect(isLocalHostname('localhost')).toBe(true)
    expect(isLocalHostname('127.0.0.1')).toBe(true)
    expect(isLocalHostname('::1')).toBe(true)
    expect(isLocalHostname('0.0.0.0')).toBe(true)
  })

  it('accepts private IP ranges (RFC1918)', () => {
    expect(isLocalHostname('192.168.1.5')).toBe(true)
    expect(isLocalHostname('10.0.0.1')).toBe(true)
    expect(isLocalHostname('172.16.0.1')).toBe(true)
    expect(isLocalHostname('172.31.255.255')).toBe(true)
  })

  it('strips port before matching', () => {
    expect(isLocalHostname('localhost:3000')).toBe(true)
    expect(isLocalHostname('192.168.1.10:3000')).toBe(true)
  })

  it('rejects public hosts', () => {
    expect(isLocalHostname('fake-tunnel.ngrok-free.app')).toBe(false)
    expect(isLocalHostname('8.8.8.8')).toBe(false)
    expect(isLocalHostname('172.32.0.1')).toBe(false)
  })
})

describe('isAuthenticated (server-side)', () => {
  // undici 的 new Request 不暴露 host 头(get('host') 恒为 null),
  // 用 Headers 显式设置以模拟 Next 服务端从真实 HTTP 请求读到的 Host 头。
  const mkReq = (host: string, cookie?: string) =>
    new Request('http://' + host + '/api/x', {
      method: 'POST',
      headers: new Headers({ host, ...(cookie ? { cookie } : {}) }),
    })

  it('bypasses for local origin without token', () => {
    expect(isAuthenticated(mkReq('localhost:3000'))).toBe(true)
  })

  it('bypasses for private LAN origin without token', () => {
    expect(isAuthenticated(mkReq('192.168.1.10:3000'))).toBe(true)
  })

  it('rejects public/tunnel origin without token', () => {
    expect(isAuthenticated(mkReq('fake-tunnel.ngrok-free.app'))).toBe(false)
  })

  it('accepts public/tunnel origin WITH a valid signed admin_token', () => {
    const token = createSessionToken()
    expect(isAuthenticated(mkReq('fake-tunnel.ngrok-free.app', `admin_token=${token}`))).toBe(true)
  })

  it('rejects public/tunnel origin WITH a forged admin_token', () => {
    // 此前 isAuthenticated 仅判 cookie 是否含 "admin_token=" 子串,任意值即可绕过;
    // 现在按 HMAC 签名校验,伪造值必须被拒。
    expect(isAuthenticated(mkReq('fake-tunnel.ngrok-free.app', 'admin_token=forged'))).toBe(false)
  })
})
