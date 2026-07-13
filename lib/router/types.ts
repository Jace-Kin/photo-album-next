import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'

export type AppRoutes = 
  | '/'
  | '/gallery'
  | '/api/photos'
  | '/api/photos/[id]'
  | '/api/albums'
  | '/api/upload'
  | '/api/settings'

export type RouteParams<T extends AppRoutes> = T extends '/api/photos/[id]' 
  ? { id: string }
  : T extends '/api/albums/[id]'
  ? { id: string }
  : Record<string, never>

export interface TypedRouter {
  push<T extends AppRoutes>(
    route: T,
    params?: RouteParams<T>,
    options?: { scroll?: boolean }
  ): void
  replace<T extends AppRoutes>(
    route: T,
    params?: RouteParams<T>,
    options?: { scroll?: boolean }
  ): void
  prefetch<T extends AppRoutes>(route: T, params?: RouteParams<T>): void
  back(): void
  forward(): void
  refresh(): void
}

export function buildPath<T extends AppRoutes>(route: T, params?: RouteParams<T>): string {
  if (!params || Object.keys(params).length === 0) return route
  
  let path = route as string
  for (const [key, value] of Object.entries(params)) {
    path = path.replace(`[${key}]`, String(value))
  }
  return path
}

export function createTypedRouter(router: AppRouterInstance): TypedRouter {
  return {
    push: (route, params, options) => {
      const path = buildPath(route, params)
      router.push(path, options)
    },
    replace: (route, params, options) => {
      const path = buildPath(route, params)
      router.replace(path, options)
    },
    prefetch: (route, params) => {
      const path = buildPath(route, params)
      router.prefetch(path)
    },
    back: () => router.back(),
    forward: () => router.forward(),
    refresh: () => router.refresh(),
  }
}

export type QueryParamValue = string | number | boolean | string[] | undefined

export interface QueryParams {
  [key: string]: QueryParamValue
}

export function buildQueryString(params: QueryParams): string {
  const searchParams = new URLSearchParams()
  
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    
    if (Array.isArray(value)) {
      value.forEach(v => searchParams.append(key, String(v)))
    } else {
      searchParams.set(key, String(value))
    }
  }
  
  const queryString = searchParams.toString()
  return queryString ? `?${queryString}` : ''
}

export function parseQueryString<T extends QueryParams>(queryString: string): Partial<T> {
  const params = new URLSearchParams(queryString)
  const result: Record<string, QueryParamValue> = {}
  
  for (const [key, value] of params.entries()) {
    if (result[key]) {
      if (Array.isArray(result[key])) {
        (result[key] as string[]).push(value)
      } else {
        result[key] = [result[key] as string, value]
      }
    } else {
      result[key] = value
    }
  }
  
  return result as Partial<T>
}

export type SortType = 'newest' | 'oldest' | 'name-asc' | 'name-desc'

export interface GalleryQueryParams extends QueryParams {
  sort?: SortType
  search?: string
  tags?: string[]
  dateStart?: string
  dateEnd?: string
}

export function buildGalleryUrl(params: GalleryQueryParams): string {
  const query = buildQueryString(params)
  return `/gallery${query}`
}

export function parseGalleryUrl(queryString: string): GalleryQueryParams {
  return parseQueryString<GalleryQueryParams>(queryString)
}

export const ROUTES = {
  home: '/',
  gallery: '/gallery',
  api: {
    photos: '/api/photos',
    photo: (id: string) => `/api/photos/${id}`,
    albums: '/api/albums',
    album: (id: string) => `/api/albums/${id}`,
    upload: '/api/upload',
    settings: '/api/settings',
  },
} as const

export function isRoute(path: string): path is AppRoutes {
  return Object.values(ROUTES).some(route => {
    if (typeof route === 'string') {
      return route === path
    }
    return Object.values(route).some(r => r === path)
  })
}
