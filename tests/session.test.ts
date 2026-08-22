import { describe, it, expect } from 'vitest'
import { createSessionToken, verifySessionToken, readCookie, hasValidSession } from '@/lib/session'

describe('session tokens', () => {
  it('createSessionToken issues verifiable tokens', () => {
    const t = createSessionToken()
    expect(typeof t).toBe('string')
    expect(t.includes('.')).toBe(true)
    expect(verifySessionToken(t)).toBe(true)
  })

  it('rejects forged / malformed tokens', () => {
    expect(verifySessionToken('forged')).toBe(false)
    expect(verifySessionToken('aaa.bbb')).toBe(false)
    expect(verifySessionToken(null)).toBe(false)
    expect(verifySessionToken(undefined)).toBe(false)
    expect(verifySessionToken('')).toBe(false)
    expect(verifySessionToken('a.')).toBe(false)
    expect(verifySessionToken('.b')).toBe(false)
  })

  it('rejects tampered signatures and payloads', () => {
    const t = createSessionToken()
    const [payload, sig] = t.split('.')
    // 篡改 payload,签名来自旧 payload -> 验签失败
    const tamperedPayload = payload.slice(0, -2) + 'XX.' + sig
    expect(verifySessionToken(tamperedPayload)).toBe(false)
    // 篡改签名
    const tamperedSig = payload + '.' + sig.slice(0, -2) + 'XX'
    expect(verifySessionToken(tamperedSig)).toBe(false)
  })
})

describe('readCookie', () => {
  it('extracts a named cookie value, ignores others', () => {
    expect(readCookie('a=1; admin_token=abc.def; b=2', 'admin_token')).toBe('abc.def')
    expect(readCookie('admin_token=abc', 'admin_token')).toBe('abc')
    expect(readCookie('x=1', 'admin_token')).toBeNull()
    expect(readCookie('', 'admin_token')).toBeNull()
    expect(readCookie('admin_token=', 'admin_token')).toBeNull()
  })
})

describe('hasValidSession', () => {
  it('validates a cookie header carrying a real token', () => {
    const token = createSessionToken()
    expect(hasValidSession(`admin_token=${token}`)).toBe(true)
    // 前后夹带其它 cookie 仍能命中
    expect(hasValidSession(`c=3; admin_token=${token}; d=4`)).toBe(true)
  })

  it('rejects a header without a valid token', () => {
    expect(hasValidSession('admin_token=forged')).toBe(false)
    expect(hasValidSession('')).toBe(false)
    expect(hasValidSession('c=3; d=4')).toBe(false)
  })
})
