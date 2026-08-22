import { getPhotosStats } from '@/lib/services/photos'
import { getCarouselItems, type CarouselItem } from '@/lib/services/carousel'
import { getCollagePhotos } from '@/lib/data/photos'
import WelcomeClient from '@/components/welcome/WelcomeClient'

// 首页轮播随时可在后台编辑（无需 rebuild），强制每次请求重新生成，不再依赖 build 时预渲染快照
// 配合 next.config Cache-Control: max-age=60, swr=300 —— 浏览器 60s 内复用缓存，过期才回源
export const dynamic = 'force-dynamic'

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