import type { Metadata, Viewport } from 'next'
// import { Inter } from 'next/font/google'  // 暂时禁用，避免 Google Fonts 连接失败
import './globals.css'
import { fontVariables, ziqumiaowu } from '@/lib/fonts'
import ThemeProvider from '@/components/ThemeProvider'
import CursorLightFollow from '@/components/CursorLightFollow'
import WebVitalsReporter from '@/components/WebVitalsReporter'
// WebVitalsReporter 用官方 useReportWebVitals 实现;此前因手写 PerformanceObserver
// 挂起生产导航而移除的版本已被替换。上线经 E2E 冒烟+浏览器双向导航实测。

// const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#f5b8b7',
}

export const metadata: Metadata = {
  title: {
    default: '溪溪成长影集',
    template: '%s | 溪溪成长影集',
  },
  description: '记录溪溪成长的每一个珍贵瞬间',
  keywords: ['影集', '成长记录', '宝宝照片', '溪溪'],
  authors: [{ name: '溪溪的爸爸妈妈' }],
  manifest: '/manifest.json',
}
const spacingScript = `
(function() {
  function getComputedFontSize(cssVarName, fallback) {
    var tempDiv = document.createElement('div');
    tempDiv.style.fontSize = 'var(' + cssVarName + ')';
    tempDiv.style.position = 'absolute';
    tempDiv.style.visibility = 'hidden';
    tempDiv.style.pointerEvents = 'none';
    document.documentElement.appendChild(tempDiv);
    var computedSize = window.getComputedStyle(tempDiv).fontSize;
    document.documentElement.removeChild(tempDiv);
    if (computedSize) {
      var parsed = parseFloat(computedSize);
      if (!isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
    return fallback;
  }
  
  function calculateAndSetSpacing() {
    var titleFontSize = getComputedFontSize('--font-size-hero-title', 48);
    var subtitleFontSize = getComputedFontSize('--font-size-hero-subtitle', 16);
    
    var heroLineSpacing = titleFontSize * 0.1;
    var heroTitleGap = subtitleFontSize * 0.5;
    
    document.documentElement.style.setProperty('--hero-line-spacing', heroLineSpacing + 'px');
    document.documentElement.style.setProperty('--hero-title-gap', heroTitleGap + 'px');
  }
  
  calculateAndSetSpacing();
  window.addEventListener('resize', calculateAndSetSpacing);
})();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN" className={fontVariables} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- Dancing Script 花体字 next/font 不提供,App Router head link 是官方支持的字体加载方式 */}
        <link
          href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: spacingScript }} />
      </head>
      <body className="">
        <ThemeProvider>
        <CursorLightFollow />
        <WebVitalsReporter />
        {children}
      </ThemeProvider>
      </body>
    </html>
  )
}

