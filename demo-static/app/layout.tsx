import type { Metadata, Viewport } from 'next'
import './globals.css'
import { fontVariables } from '@/lib/fonts'
import ThemeProvider from '@/components/ThemeProvider'
import CursorLightFollow from '@/components/CursorLightFollow'
import WebVitalsReporter from '@/components/WebVitalsReporter'

const BASE = process.env.NEXT_PUBLIC_DEMO_BASE_PATH || ''

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#f5b8b7',
}

export const metadata: Metadata = {
  title: {
    default: '溪溪成长影集 · Demo',
    template: '%s | 溪溪成长影集 Demo',
  },
  description: '溪溪成长影集静态演示：复用真实前端组件，仅照片替换为 CC0 示例素材。',
  manifest: `${BASE}/manifest.json`,
  icons: { icon: `${BASE}/icon.svg` },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={fontVariables} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ThemeProvider>
          <CursorLightFollow />
          <WebVitalsReporter />
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
