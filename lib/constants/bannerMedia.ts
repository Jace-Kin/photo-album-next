export interface MediaItem {
  type: 'image' | 'video'
  src: string
  poster?: string
  blurDataURL?: string
}

const shimmer = (w: number, h: number) => `
<svg width="${w}" height="${h}" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <linearGradient id="g">
      <stop stop-color="#f0f0f0" offset="20%" />
      <stop stop-color="#e0e0e0" offset="50%" />
      <stop stop-color="#f0f0f0" offset="70%" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#f0f0f0" />
  <rect id="r" width="${w}" height="${h}" fill="url(#g)" />
  <animate xlink:href="#r" attributeName="x" from="-${w}" to="${w}" dur="1s" repeatCount="indefinite"  />
</svg>`

const toBase64 = (str: string) => typeof window === 'undefined'
  ? Buffer.from(str).toString('base64')
  : window.btoa(str)

export const getShimmer = (w: number = 1920, h: number = 1080) => 
  `data:image/svg+xml;base64,${toBase64(shimmer(w, h))}`

export const BANNER_MEDIA: MediaItem[] = [
  { type: 'image', src: '/photos/mmexport1762069484780.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1762069508750.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1762069536535.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1762069571436.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1762069575384.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1766322287084.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1766322321268.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/mmexport1766322329757.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/IMG_20260216_090024.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/IMG_20260216_090300.jpg', blurDataURL: getShimmer() },
  { type: 'image', src: '/photos/IMG_20260216_101426.jpg', blurDataURL: getShimmer() },
]
