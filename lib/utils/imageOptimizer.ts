export interface OptimizedImage {
  thumbnail: string
  original: string
  width: number
  height: number
}

const THUMBNAIL_MAX_WIDTH = 400
const THUMBNAIL_MAX_HEIGHT = 400
const THUMBNAIL_QUALITY = 0.8

const thumbnailCache = new Map<string, OptimizedImage>()

export function optimizeImage(src: string): Promise<OptimizedImage> {
  return new Promise((resolve, reject) => {
    if (thumbnailCache.has(src)) {
      resolve(thumbnailCache.get(src)!)
      return
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'
    
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      
      if (!ctx) {
        reject(new Error('Failed to get canvas context'))
        return
      }

      let { width, height } = img
      
      if (width > THUMBNAIL_MAX_WIDTH || height > THUMBNAIL_MAX_HEIGHT) {
        const ratio = Math.min(
          THUMBNAIL_MAX_WIDTH / width,
          THUMBNAIL_MAX_HEIGHT / height
        )
        width = Math.round(width * ratio)
        height = Math.round(height * ratio)
      }

      canvas.width = width
      canvas.height = height
      
      ctx.drawImage(img, 0, 0, width, height)
      
      const thumbnail = canvas.toDataURL('image/jpeg', THUMBNAIL_QUALITY)
      
      const result: OptimizedImage = {
        thumbnail,
        original: src,
        width: img.naturalWidth,
        height: img.naturalHeight,
      }
      
      thumbnailCache.set(src, result)
      resolve(result)
    }
    
    img.onerror = () => {
      reject(new Error(`Failed to load image: ${src}`))
    }
    
    img.src = src
  })
}

export function preloadImages(urls: string[]): Promise<void[]> {
  return Promise.all(
    urls.map(url => 
      new Promise<void>((resolve) => {
        const img = new Image()
        img.onload = () => resolve()
        img.onerror = () => resolve()
        img.src = url
      })
    )
  )
}

export function clearThumbnailCache(): void {
  thumbnailCache.clear()
}

export function getCacheSize(): number {
  let size = 0
  thumbnailCache.forEach((value) => {
    size += value.thumbnail.length
  })
  return size
}

export function getCacheCount(): number {
  return thumbnailCache.size
}
