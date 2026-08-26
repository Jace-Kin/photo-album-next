import type { NextConfig } from 'next'
import path from 'path'

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // 圈定产物追踪根:tunnel-service 会探测项目外路径(用户主目录下的 ngrok/cloudflared),
  // 不设此项时 Turbopack 追踪器会沿引用链把整个项目(含 next.config.ts)圈进 NFT 清单,
  // 触发 "Encountered unexpected file in NFT list" 警告(参考 vercel/next.js#92639)。
  outputFileTracingRoot: path.join(process.cwd()),
  turbopack: {
    root: path.join(process.cwd()),
  },

  // ffmpeg-static 靠 __dirname 定位二进制,pdfkit 动态读字体文件——
  // 打进 bundle 会破坏路径解析,必须保持为服务端外部包
  serverExternalPackages: ['ffmpeg-static', 'pdfkit'],
  
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 96, 128, 256, 384],
    qualities: [75, 80, 85, 90],
    minimumCacheTTL: 60 * 60 * 24 * 365,
    // 安全收紧:全站 <Image> 只用本地 /photos 路径(音乐封面走 listen1 白名单代理 + 原生 img),
    // 不配置 remotePatterns => 远程 URL 一律拒绝,/_next/image 不再可被当作任意远程图中继。
    // dangerouslyAllowSVG 保持默认 false:上传白名单无 SVG,开启只增加 XSS 面。
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    localPatterns: [
      // video thumbnails: search 留 undefined，让 Next.js 跳过 query 安全校验（match-local-pattern 对 search 做精确匹配非 glob）
      { pathname: '/_videothumbs/**' },
      // other local images only allow no query, retain Next.js default safety strategy
      { pathname: '**', search: '' },
    ],
  },
  
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      'zod',
    ],
  },
  
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  
  poweredByHeader: false,
  generateEtags: false,
  
  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{kebabCase member}}',
    },
  },
  
  headers: async () => [
    {
      source: '/photos/:path*',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=31536000, immutable',
        },
      ],
    },
    {
      source: '/gallery',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=60, stale-while-revalidate=300',
        },
      ],
    },
    {
      source: '/home',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=60, stale-while-revalidate=300',
        },
      ],
    },
    {
      source: '/_next/static/:path*',
      headers: [
        {
          key: 'Cache-Control',
          value: process.env.NODE_ENV === 'production'
            ? 'public, max-age=31536000, immutable'
            : 'no-cache, no-store, must-revalidate',
        },
      ],
    },
  ],
  
  redirects: async () => [
    {
      source: '/',
      destination: '/home',
      permanent: true,
    },
  ]
}

export default nextConfig
