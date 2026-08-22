import { describe, it, expect } from 'vitest'
import { requireAdmin, getAuthRole } from '@/lib/auth'
import { createSessionToken } from '@/lib/session'

function mk(o: { host?: string; xff?: string | null; cookie?: string } = {}) {
  const h = new Headers()
  if (o.host) h.set('host', o.host)
  if (o.xff) h.set('x-forwarded-for', o.xff)
  if (o.cookie) h.set('cookie', o.cookie)
  return new Request('https://example.com/api/photos', { method: 'POST', headers: h })
}
function tok(role: 'admin' | 'visitor') { return 'admin_token=' + createSessionToken(role) }

describe('requireAdmin', () => {
  it('local direct ok', () => expect(requireAdmin(mk({ host: 'localhost:3000' })).ok).toBe(true))
  it('local proxy xff 127 ok', () => expect(requireAdmin(mk({ host: 'localhost:3000', xff: '127.0.0.1' })).ok).toBe(true))
  it('private xff ok', () => expect(requireAdmin(mk({ host: 'localhost:3000', xff: '192.168.1.5' })).ok).toBe(true))
  it('admin token ok', () => expect(requireAdmin(mk({ host: 'public.example.com', xff: '1.2.3.4', cookie: tok('admin') })).ok).toBe(true))
  it('visitor token 403', () => {
    const r = requireAdmin(mk({ host: 'public.example.com', xff: '1.2.3.4', cookie: tok('visitor') }))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(403)
      expect(r.error).toContain('\u8bbf\u95ee\u8005')
    }
  })
  it('no token 401', () => {
    const r = requireAdmin(mk({ host: 'public.example.com', xff: '1.2.3.4' }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.status).toBe(401)
  })
  it('legacy no-role token admin allow', () => expect(requireAdmin(mk({ host: 'public.example.com', xff: '1.2.3.4', cookie: 'admin_token=' + createSessionToken() })).ok).toBe(true))
  it('corrupt token 401', () => {
    const r = requireAdmin(mk({ host: 'public.example.com', xff: '1.2.3.4', cookie: 'admin_token=BAD.BAD' }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.status).toBe(401)
  })
})

describe('getAuthRole', () => {
  it('local returns local', () => expect(getAuthRole(mk({ host: 'localhost:3000' }))).toBe('local'))
  it('admin returns admin', () => expect(getAuthRole(mk({ host: 'public.com', xff: '1.1.1.1', cookie: tok('admin') }))).toBe('admin'))
  it('visitor returns visitor', () => expect(getAuthRole(mk({ host: 'public.com', xff: '1.1.1.1', cookie: tok('visitor') }))).toBe('visitor'))
  it('no token null', () => expect(getAuthRole(mk({ host: 'public.com', xff: '1.1.1.1' }))).toBeNull())
})
