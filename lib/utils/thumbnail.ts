export interface ThumbnailResult {
  dataUrl: string
  width: number
  height: number
}

export async function generateVideoThumbnail(
  videoFile: File,
  options: {
    time?: number
    maxWidth?: number
    maxHeight?: number
    quality?: number
  } = {}
): Promise<ThumbnailResult> {
  const {
    time = 0,
    maxWidth = 640,
    maxHeight = 480,
    quality = 0.8
  } = options

  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')

    if (!ctx) {
      reject(new Error('Canvas context not available'))
      return
    }

    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    const videoUrl = URL.createObjectURL(videoFile)

    video.onloadedmetadata = () => {
      video.currentTime = time
    }

    video.onseeked = () => {
      const { videoWidth, videoHeight } = video
      
      let targetWidth = videoWidth
      let targetHeight = videoHeight
      
      if (targetWidth > maxWidth) {
        targetHeight = (maxWidth / targetWidth) * targetHeight
        targetWidth = maxWidth
      }
      
      if (targetHeight > maxHeight) {
        targetWidth = (maxHeight / targetHeight) * targetWidth
        targetHeight = maxHeight
      }

      targetWidth = Math.round(targetWidth)
      targetHeight = Math.round(targetHeight)

      canvas.width = targetWidth
      canvas.height = targetHeight

      ctx.drawImage(video, 0, 0, targetWidth, targetHeight)

      const dataUrl = canvas.toDataURL('image/jpeg', quality)

      URL.revokeObjectURL(videoUrl)

      resolve({
        dataUrl,
        width: targetWidth,
        height: targetHeight
      })
    }

    video.onerror = () => {
      URL.revokeObjectURL(videoUrl)
      reject(new Error('Failed to load video'))
    }

    video.src = videoUrl
    video.load()
  })
}

export async function generateImageThumbnail(
  imageFile: File,
  options: {
    maxWidth?: number
    maxHeight?: number
    quality?: number
  } = {}
): Promise<ThumbnailResult> {
  const {
    maxWidth = 640,
    maxHeight = 480,
    quality = 0.8
  } = options

  return new Promise((resolve, reject) => {
    const img = new Image()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')

    if (!ctx) {
      reject(new Error('Canvas context not available'))
      return
    }

    const imageUrl = URL.createObjectURL(imageFile)

    img.onload = () => {
      let targetWidth = img.naturalWidth
      let targetHeight = img.naturalHeight

      if (targetWidth > maxWidth) {
        targetHeight = (maxWidth / targetWidth) * targetHeight
        targetWidth = maxWidth
      }

      if (targetHeight > maxHeight) {
        targetWidth = (maxHeight / targetHeight) * targetWidth
        targetHeight = maxHeight
      }

      targetWidth = Math.round(targetWidth)
      targetHeight = Math.round(targetHeight)

      canvas.width = targetWidth
      canvas.height = targetHeight

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

      const dataUrl = canvas.toDataURL('image/jpeg', quality)

      URL.revokeObjectURL(imageUrl)

      resolve({
        dataUrl,
        width: targetWidth,
        height: targetHeight
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(imageUrl)
      reject(new Error('Failed to load image'))
    }

    img.src = imageUrl
  })
}

export function isVideoFile(file: File): boolean {
  const videoTypes = [
    'video/mp4',
    'video/quicktime',
    'video/x-msvideo',
    'video/webm',
  ]
  
  const extension = '.' + file.name.split('.').pop()?.toLowerCase()
  const videoExtensions = ['.mp4', '.mov', '.avi', '.webm']
  
  return videoTypes.includes(file.type) || videoExtensions.includes(extension)
}

export function isImageFile(file: File): boolean {
  const imageTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/heic',
    'image/heif',
  ]
  
  const extension = '.' + file.name.split('.').pop()?.toLowerCase()
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif']
  
  return imageTypes.includes(file.type) || imageExtensions.includes(extension)
}

export async function generateThumbnail(
  file: File,
  options: {
    maxWidth?: number
    maxHeight?: number
    quality?: number
  } = {}
): Promise<ThumbnailResult | null> {
  if (isVideoFile(file)) {
    return generateVideoThumbnail(file, options)
  }
  
  if (isImageFile(file)) {
    return generateImageThumbnail(file, options)
  }
  
  return null
}
