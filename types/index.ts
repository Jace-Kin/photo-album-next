export interface Photo {
  id: string
  filename: string
  path: string
  date: Date
  exifDate?: Date | null
  description?: string | null
  order: number
  isCover: boolean
  isFavorite?: boolean
  tags: { id: string; name: string }[]
  createdAt: Date
  updatedAt: Date
  type?: 'image' | 'video'
  // 可选原图尺寸：真实数据由同步/上传写入；demo 数据用于首页拼图选择横竖比例。
  width?: number | null
  height?: number | null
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

export type SortType = 'asc' | 'desc'

export type ExpiryOption = 1 | 3 | 7 | 30 | 0
