import { describe, it, expect } from 'vitest'
import { hashPassword } from '@/lib/auth'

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