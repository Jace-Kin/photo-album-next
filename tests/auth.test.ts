import { describe, it, expect } from 'vitest'
import { hashPassword, isAuthenticated, isLocalHostname } from '@/lib/auth'
import { createSessionToken } from '@/lib/session'

describe('hashPassword', () => {
  // P0-3 修复后密码哈希改为 PBKDF2-SHA256 + 随机 salt + 10万轮,
  // 存储格式 pbkdf2$100000$<saltHex>$<hashHex>;随机 salt 意味着同一密码两次哈希必然不同。
  it('produces PBKDF2 format hash', async () => {
    const hash = await hashPassword('test')
    expect(hash).toMatch(/^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/)
  })

  it('uses random salt: same password hashes differently', async () => {
    const hash1 = await hashPassword('test-password')
    const hash2 = await hashPassword('test-password')
    expect(hash1).not.toBe(hash2)
  })

  it('produces different hashes for different passwords', async () => {
    const hash1 = await hashPassword('password1')
    const hash2 = await hashPassword('password2')
    expect(hash1).not.toBe(hash2)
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
    expect(isAuthenticated(mkReq('fake-tunnel.ngrok-free.app', 'admin_token=' + token))).toBe(true)
  })

  it('rejects public/tunnel origin WITH a forged admin_token', () => {
    expect(isAuthenticated(mkReq('fake-tunnel.ngrok-free.app', 'admin_token=forged'))).toBe(false)
  })
})
