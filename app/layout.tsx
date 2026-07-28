import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { fontVariables, ziqumiaowu } from '@/lib/fonts'
import ThemeProvider from '@/components/ThemeProvider'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
}

export const metadata: Metadata = {
  title: '溪溪成长影集',
  description: '记录溪溪成长的每一个珍贵瞬间',
  keywords: ['影集', '成长记录', '宝宝照片'],
  authors: [{ name: '溪溪的爸爸妈妈' }],
}

const spacingScript = `
(function() {
  function getComputedFontSize(cssVarName, fallback) {
    try {
      var tempDiv = document.createElement('div');
      tempDiv.style.fontSize = 'var(' + cssVarName + ')';
      tempDiv.style.position = 'absolute';
      tempDiv.style.visibility = 'hidden';
      tempDiv.style.pointerEvents = 'none';
      document.documentElement.appendChild(tempDiv);
      var computedSize = window.getComputedStyle(tempDiv).fontSize;
      document.documentElement.removeChild(tempDiv);
      var parsed = parseFloat(computedSize);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    } catch(e) {}
    return fallback;
  }
  function calculateAndSetSpacing() {
    if (typeof window === 'undefined') return;
    var titleFontSize = getComputedFontSize('--font-size-hero-title', 48);
    var subtitleFontSize = getComputedFontSize('--font-size-hero-subtitle', 16);
    document.documentElement.style.setProperty('--hero-line-spacing', (titleFontSize * 0.1) + 'px');
    document.documentElement.style.setProperty('--hero-title-gap', (subtitleFontSize * 0.5) + 'px');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', calculateAndSetSpacing);
  } else { calculateAndSetSpacing(); }
  window.addEventListener('resize', calculateAndSetSpacing);
})();
`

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
        <script dangerouslySetInnerHTML={{ __html: spacingScript }} />
      </head>
      <body className={inter.className}>
        <ErrorBoundary>
          <ThemeProvider>{children}</ThemeProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}