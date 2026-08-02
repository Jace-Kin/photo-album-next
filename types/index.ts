export interface Photo {
  id: string
  filename: string
  path: string
  date: Date
  exifDate?: Date | null
  description?: string | null
  order: number
  isCover: boolean
  tags: { id: string; name: string }[]
  createdAt: Date
  updatedAt: Date
  type?: 'image' | 'video'
  thumbnailPath?: string | null
  livePhotoVideoPath?: string | null
  dateModified?: boolean
}

export interface Tag {
  id: string
  name: string
}

export interface ShareLink {
  id: string
  url: string
  expiryDate?: Date | null
  createdAt: Date
  accessCount: number
}

export interface Settings {
  id: string
  shareBaseUrl?: string | null
  autoPlayInterval: number
  updatedAt: Date
}

export interface CollagePhoto {
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}

export interface GridCellIndex {
  photoIndex: number
  colSpan: number
  rowSpan: number
}

export interface PhotoFormData {
  filename: string
  path: string
  date: string
  exifDate?: string
  description?: string
  tags?: string[]
}

export type SortType = 'asc' | 'desc' | 'custom'

export type ExpiryOption = 1 | 3 | 7 | 30 | 0
