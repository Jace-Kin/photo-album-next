import { getPhotosStats } from '@/lib/services/photos'
import { getCollagePhotos } from '@/lib/data/photos'
import WelcomeClient from '@/components/welcome/WelcomeClient'

export default async function WelcomePage() {
  let stats: any = { count: 0, growthMonths: 0 }
  try {
    stats = await getPhotosStats()
  } catch (error) {
    console.warn('Failed to load stats from database')
  }
  
  const collagePhotos = await getCollagePhotos()
  
  return (
    <WelcomeClient
      initialStats={stats}
      initialCollagePhotos={collagePhotos}
    />
  )
}