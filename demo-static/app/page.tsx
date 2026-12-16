import WelcomeClient from '@/components/welcome/WelcomeClient'
import DemoBanner from '@/components/demo/DemoBanner'
import {
  getDemoStats,
  getDemoCollagePhotos,
  getDemoCarouselItems,
} from '@/lib/demo'

const BASE = process.env.NEXT_PUBLIC_DEMO_BASE_PATH || ''
const withBase = (path: string) => (BASE ? `${BASE}${path}` : path)

export default function DemoHomePage() {
  // 与 app/home/page.tsx 完全相同的组件，只替换数据源。
  return (
    <>
      <WelcomeClient
        initialStats={getDemoStats()}
        initialCollagePhotos={getDemoCollagePhotos().map((photo) => ({
          ...photo,
          path: withBase(photo.path),
        }))}
        initialCarouselItems={getDemoCarouselItems().map((item) => ({
          ...item,
          src: withBase(item.src),
          poster: item.poster ? withBase(item.poster) : item.poster,
        }))}
      />
      <DemoBanner />
    </>
  )
}
