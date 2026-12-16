import { Suspense } from 'react'
import GalleryClient from '@/components/gallery/GalleryClient'
import DemoBanner from '@/components/demo/DemoBanner'
import { getDemoPhotos, getDemoCarouselItems } from '@/lib/demo'

const BASE = process.env.NEXT_PUBLIC_DEMO_BASE_PATH || ''
const withBase = (path: string) => (BASE ? `${BASE}${path}` : path)

export default function DemoGalleryPage() {
  // 与 app/gallery/page.tsx 完全相同的 GalleryClient，仅 data + demoMode 不同。
  const photos = getDemoPhotos().map((photo) => ({
    ...photo,
    path: withBase(photo.path),
  }))
  const carousel = getDemoCarouselItems().map((item) => ({
    ...item,
    src: withBase(item.src),
    poster: item.poster ? withBase(item.poster) : item.poster,
  }))

  return (
    <>
      <Suspense>
        <GalleryClient
          initialPhotos={photos}
          initialCarouselItems={carousel}
          demoMode
        />
      </Suspense>
      <DemoBanner />
    </>
  )
}
