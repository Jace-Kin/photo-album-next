import type { NextConfig } from 'next'
import path from 'path'

// GitHub Pages 项目站点部署在 /photo-album-next/ 下。
// 本地预览可设置 DEMO_BASE_PATH='' 关闭前缀。
const basePath = process.env.DEMO_BASE_PATH ?? '/photo-album-next'

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: basePath || undefined,
  images: {
    // 静态托管没有 /_next/image 优化器
    unoptimized: true,
  },
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname, '..'),
  turbopack: {
    root: path.join(__dirname, '..'),
    // 真实组件直接 import 了 server actions；静态 demo 用 no-op 版本替换，
    // 避免把 Prisma/fs 打进客户端，也避免静态导出拒绝 server action。
    resolveAlias: {
      '@/lib/actions/photos': './mocks/actions-photos.ts',
      '@/lib/actions/upload': './mocks/actions-upload.ts',
      '@/lib/actions/carousel': './mocks/actions-carousel.ts',
      '@/lib/actions/welcome': './mocks/actions-welcome.ts',
    },
  },
  env: {
    NEXT_PUBLIC_DEMO_BASE_PATH: basePath,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
}

export default nextConfig
