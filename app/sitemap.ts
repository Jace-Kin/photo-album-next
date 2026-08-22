import { getAllPhotos } from '@/lib/services/photos'

export default async function sitemap() {
  const photos = await getAllPhotos()
  
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://your-domain.com'
  
  const photoPages = photos.map((photo) => ({
    url: `${siteUrl}/gallery?photo=${photo.id}`,
    lastModified: new Date(photo.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }))
  
  return [
    {
      url: `${siteUrl}/home`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 1,
    },
    {
      url: `${siteUrl}/gallery`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    },
    ...photoPages.slice(0, 1000),
  ]
}