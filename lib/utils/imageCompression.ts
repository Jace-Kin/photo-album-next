// Lazy load sharp to avoid native module issues during build
let _sharp: any = null
async function getSharp() {
  if (!_sharp) {
    const mod = await import('sharp')
    _sharp = mod.default
  }
  return _sharp
}
import path from 'path'

const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov'] as const
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'] as const
export const ALLOWED_EXTENSIONS = [...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_VIDEO_EXTENSIONS] as const

// Configurable via environment variables
export const MAX_UPLOAD_SIZE = parseInt(process.env.MAX_UPLOAD_SIZE_MB || '50', 10) * 1024 * 1024
export const DEFAULT_COMPRESS_WIDTH = parseInt(process.env.IMAGE_COMPRESS_WIDTH || '2400', 10)
export const DEFAULT_COMPRESS_QUALITY = parseInt(process.env.IMAGE_COMPRESS_QUALITY || '80', 10)
export const PHOTOS_DIR = process.env.PHOTOS_DIR || path.join(process.cwd(), 'public', 'photos')

export function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()!.toLowerCase() : ''
}

export function isImageFile(extension: string): boolean {
  return ALLOWED_IMAGE_EXTENSIONS.includes(extension as any)
}

export function isVideoFile(extension: string): boolean {
  return ALLOWED_VIDEO_EXTENSIONS.includes(extension as any)
}

export function isAllowedExtension(filename: string): boolean {
  const ext = getFileExtension(filename)
  return ext !== '' && ALLOWED_EXTENSIONS.includes(ext as any)
}

export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/\.\.[\/\\]/g, '_')        // 路径穿越段 ../ ..\ 折叠为单 _（与下行配合产出 ___etc_passwd）
    .replace(/[\/\\:*?"<>|]+/g, '_')       // 连续危险符折叠为单 _
    .replace(/\.{2,}/g, '_')              // 残留多点折叠为单 _
    .replace(/^\.+/, '')                  // 去除前导隐藏点（.bashrc 类）
    .slice(0, 255)
}

export interface CompressResult {
  buffer: Buffer
  width: number
  height: number
  isVideo: boolean
}

export async function compressImageBuffer(buffer: Buffer, filename: string): Promise<CompressResult> {
  const ext = getFileExtension(filename)
  
  if (ALLOWED_VIDEO_EXTENSIONS.includes(ext as any)) {
    return { buffer, width: 0, height: 0, isVideo: true }
  }
  
  let width = 0
  let height = 0
  try {
    const Sharp = await getSharp()
    const meta = await Sharp(buffer).metadata()
    width = meta.width || 0
    height = meta.height || 0
    const maxSide = Math.max(width, height)
    
    const Sharp2 = await getSharp()
    let pipeline = Sharp2(buffer)
    
    if (maxSide > DEFAULT_COMPRESS_WIDTH) {
      pipeline = pipeline.resize(DEFAULT_COMPRESS_WIDTH, DEFAULT_COMPRESS_WIDTH, {
        fit: 'inside',
        withoutEnlargement: true,
      })
    }
    
    const optimized = await pipeline.jpeg({
      quality: DEFAULT_COMPRESS_QUALITY,
      mozjpeg: true,
      progressive: true,
    }).toBuffer()
    
    return {
      buffer: optimized,
      width: maxSide > DEFAULT_COMPRESS_WIDTH ? DEFAULT_COMPRESS_WIDTH : width,
      height: maxSide > DEFAULT_COMPRESS_WIDTH
        ? Math.round(DEFAULT_COMPRESS_WIDTH * (height / width))
        : height,
      isVideo: false,
    }
  } catch (error) {
    console.warn('Image compression failed, using original:', error)
    return { buffer, width, height, isVideo: false }
  }
}