import { describe, it, expect } from 'vitest'
import { sanitizeFilename } from '../lib/utils/security'

describe('sanitizeFilename', () => {
  it('should replace dangerous characters', () => {
    expect(sanitizeFilename('test/file.jpg')).toBe('test_file.jpg')
    expect(sanitizeFilename('path\\\\to\\\\img.png')).toBe('path_to_img.png')
    expect(sanitizeFilename('name:"bad"?file.txt')).toBe('name_bad_file.txt')
  })

  it('should prevent path traversal', () => {
    expect(sanitizeFilename('../../../etc/passwd')).toBe('____etc_passwd')
    expect(sanitizeFilename('../secret.jpg')).toBe('_secret.jpg')
  })

  it('should trim to 255 chars', () => {
    const longName = 'a'.repeat(300) + '.jpg'
    expect(sanitizeFilename(longName).length).toBe(255)
  })

  it('should preserve safe filenames', () => {
    expect(sanitizeFilename('IMG_20260216.jpg')).toBe('IMG_20260216.jpg')
    expect(sanitizeFilename('my-photo (1).png')).toBe('my-photo (1).png')
  })
})