import { getAllPhotos } from '@/lib/services/photos'
import GalleryClient from '@/components/gallery/GalleryClient'

export default async function GalleryPage() {
  let photos: any[] = []
  try {
    photos = await getAllPhotos()
  } catch (error) {
    console.warn('Failed to load photos from database, using empty gallery')
  }
  
  return <GalleryClient initialPhotos={photos} />
}