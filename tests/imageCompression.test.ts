import { describe, it, expect } from 'vitest'
import {
  sanitizeFilename,
  getFileExtension,
  isAllowedExtension,
  isImageFile,
  isVideoFile,
  compressImageBuffer,
  DEFAULT_COMPRESS_WIDTH,
  DEFAULT_COMPRESS_QUALITY,
} from '@/lib/utils/imageCompression'

describe('sanitizeFilename', () => {
  it('should replace dangerous characters', () => {
    expect(sanitizeFilename('test/file.jpg')).toBe('test_file.jpg')
    expect(sanitizeFilename('path\\\\to\\\\img.png')).toBe('path_to_img.png')
    expect(sanitizeFilename('name:"bad"?file.txt')).toBe('name_bad_file.txt')
  })

  it('should prevent path traversal', () => {
    expect(sanitizeFilename('../../../etc/passwd')).toBe('___etc_passwd')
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

describe('getFileExtension', () => {
  it('should return lowercase extension', () => {
    expect(getFileExtension('photo.JPG')).toBe('jpg')
    expect(getFileExtension('video.MP4')).toBe('mp4')
  })

  it('should return empty string for no extension', () => {
    expect(getFileExtension('photo')).toBe('')
  })
})

describe('isAllowedExtension', () => {
  it('should allow image extensions', () => {
    expect(isAllowedExtension('photo.jpg')).toBe(true)
    expect(isAllowedExtension('photo.png')).toBe(true)
    expect(isAllowedExtension('photo.webp')).toBe(true)
  })

  it('should allow video extensions', () => {
    expect(isAllowedExtension('video.mp4')).toBe(true)
    expect(isAllowedExtension('video.mov')).toBe(true)
  })

  it('should disallow unsafe extensions', () => {
    expect(isAllowedExtension('script.exe')).toBe(false)
    expect(isAllowedExtension('file.sh')).toBe(false)
  })
})

describe('isImageFile / isVideoFile', () => {
  it('should classify jpg as image', () => {
    expect(isImageFile('jpg')).toBe(true)
    expect(isVideoFile('jpg')).toBe(false)
  })

  it('should classify mp4 as video', () => {
    expect(isVideoFile('mp4')).toBe(true)
    expect(isImageFile('mp4')).toBe(false)
  })
})