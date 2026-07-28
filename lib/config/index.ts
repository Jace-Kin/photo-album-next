import { z } from 'zod'

const appConfigSchema = z.object({
  app: z.object({
    name: z.string(),
    description: z.string(),
    url: z.string().url(),
  }),
  images: z.object({
    qualities: z.array(z.number()),
    deviceSizes: z.array(z.number()),
    imageSizes: z.array(z.number()),
    formats: z.array(z.string()),
  }),
  cache: z.object({
    maxAge: z.number(),
    staleWhileRevalidate: z.number(),
  }),
  features: z.object({
    musicPlayer: z.boolean(),
    share: z.boolean(),
    edit: z.boolean(),
    export: z.boolean(),
  }),
})

export type AppConfig = z.infer<typeof appConfigSchema>

export const config = {
  app: {
    name: 'My Princess Photo Album',
    description: 'A beautiful photo album for precious memories',
    url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  },
  
  images: {
    qualities: [75, 80, 85, 90],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    formats: ['image/avif', 'image/webp'],
  },
  
  cache: {
    maxAge: 60,
    staleWhileRevalidate: 300,
    get header() {
      return `public, max-age=${this.maxAge}, stale-while-revalidate=${this.staleWhileRevalidate}`
    },
  },
  
  features: {
    musicPlayer: true,
    share: true,
    edit: true,
    export: true,
  },
  
  fonts: {
    preload: ['Inter', 'Dancing Script'],
    display: 'swap' as const,
  },
  
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    '2xl': 1536,
  },
  
  api: {
    photos: '/api/photos',
    upload: '/api/upload',
    settings: '/api/settings',
    albums: '/api/albums',
  },
  
  routes: {
    home: '/',
    gallery: '/gallery',
  },
} as const

export function getConfig<K extends keyof typeof config>(key: K): (typeof config)[K] {
  return config[key]
}

export function validateConfig(): boolean {
  try {
    appConfigSchema.parse(config)
    return true
  } catch (error) {
    console.error('Config validation failed:', error)
    return false
  }
}

export type ConfigKey = keyof typeof config
export type ConfigValue<K extends ConfigKey> = (typeof config)[K]
