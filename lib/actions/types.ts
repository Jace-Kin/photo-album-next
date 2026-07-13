import type { Photo } from '@/types'

export interface ActionResult<T = void> {
  success: boolean
  data?: T
  error?: string
}

export interface PhotoActionResult extends ActionResult<Photo> {
  photo?: Photo
}

export interface UploadActionResult extends ActionResult<Photo> {
  photo?: Photo
}