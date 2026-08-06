import { getPhotosStats } from '@/lib/services/photos'
import { getCarouselItems, type CarouselItem } from '@/lib/services/carousel'
import { getCollagePhotos } from '@/lib/data/photos'
import WelcomeClient from '@/components/welcome/WelcomeClient'

export default async function WelcomePage() {
  let stats = { count: 0, growthMonths: 0 }
  try {
    stats = await getPhotosStats()
  } catch (error) {
    console.warn('Failed to load stats from database')
  }
  
  const collagePhotos = await getCollagePhotos()
  let carouselItems: CarouselItem[] = []
  try {
    carouselItems = await getCarouselItems()
  } catch (e) {
    console.warn('Failed to load carousel items from database')
  }

  return (
    <WelcomeClient
      initialStats={stats}
      initialCollagePhotos={collagePhotos}
      initialCarouselItems={carouselItems}
    />
  )
}