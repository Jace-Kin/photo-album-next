export const shimmer = (width: number, height: number): string => {
  return `
    <svg width="${width}" height="${height}" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <defs>
        <linearGradient id="g">
          <stop stop-color="#f5b8b7" offset="0%" />
          <stop stop-color="#e8a0a0" offset="50%" />
          <stop stop-color="#f5b8b7" offset="100%" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="#f0d0d0" />
      <rect id="r" width="${width}" height="${height}" fill="url(#g)" />
      <animate xlink:href="#r" attributeName="x" from="-${width}" to="${width}" dur="1s" repeatCount="indefinite"  />
    </svg>`
}

export const toBase64 = (str: string): string => {
  return typeof window === 'undefined'
    ? Buffer.from(str).toString('base64')
    : window.btoa(str)
}

export const generatePlaceholderURL = (width: number = 10, height: number = 10): string => {
  return `data:image/svg+xml;base64,${toBase64(shimmer(width, height))}`
}

export const generateBlurPlaceholder = (color: string = '#f5b8b7'): string => {
  const svg = `
    <svg width="10" height="10" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="${color}"/>
    </svg>
  `
  return `data:image/svg+xml;base64,${toBase64(svg)}`
}

const placeholderCache = new Map<string, string>()

export const getCachedPlaceholder = (key: string, color?: string): string => {
  if (placeholderCache.has(key)) {
    return placeholderCache.get(key)!
  }
  const placeholder = generateBlurPlaceholder(color)
  placeholderCache.set(key, placeholder)
  return placeholder
}

export const clearPlaceholderCache = (): void => {
  placeholderCache.clear()
}

export const getPlaceholderCacheSize = (): number => {
  return placeholderCache.size
}

export const generateGradientPlaceholder = (
  colors: string[] = ['#f5b8b7', '#e8a0a0', '#f5b8b7'],
  width: number = 10,
  height: number = 10
): string => {
  const gradientStops = colors
    .map((color, index) => {
      const offset = (index / (colors.length - 1)) * 100
      return `<stop stop-color="${color}" offset="${offset}%" />`
    })
    .join('')

  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          ${gradientStops}
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#grad)"/>
    </svg>
  `
  return `data:image/svg+xml;base64,${toBase64(svg)}`
}

export const PLACEHOLDER_COLORS = {
  pink: ['#f5b8b7', '#e8a0a0', '#f5b8b7'],
  blue: ['#a8d8ea', '#87ceeb', '#a8d8ea'],
  purple: ['#dda0dd', '#da70d6', '#dda0dd'],
  gray: ['#e5e5e5', '#d4d4d4', '#e5e5e5'],
  warm: ['#ffecd2', '#fcb69f', '#ffecd2'],
} as const

export type PlaceholderColorKey = keyof typeof PLACEHOLDER_COLORS
