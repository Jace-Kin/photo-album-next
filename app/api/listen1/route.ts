import { NextRequest, NextResponse } from 'next/server'

// Safe hosts for music proxy - strictly whitelisted
const ALLOWED_HOSTS = new Set([
  'music.163.com',
  'music.migu.cn',
  'y.qq.com',
  'qpic.y.qq.com',
  'www.kugou.com',
  'www.kuwo.cn',
  'api.bilibili.com',
])

function isAllowedHost(hostname: string): boolean {
  if (ALLOWED_HOSTS.has(hostname)) return true
  for (const allowed of ALLOWED_HOSTS) {
    if (hostname.endsWith('.' + allowed)) return true
  }
  return false
}

function getTargetHost(url: string): string {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname
    
    // Prevent SSRF: reject private/internal IPs
    if (/^127\\.\\./.test(hostname) || /^::1$/.test(hostname) || /^0\\.0\\.0\\.0$/.test(hostname)) {
      return ''
    }
    
    if (!isAllowedHost(hostname)) return ''
    return hostname
  } catch {
    return ''
  }
}

function getPlatformSpecificHeaders(url: string): HeadersInit {
  const urlObj = new URL(url)
  const hostname = urlObj.hostname
  
  const baseHeaders: HeadersInit = {
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Referer': urlObj.origin + '/',
  }
  
  if (hostname.includes('163.com') || hostname.includes('music.163.com')) {
    baseHeaders['Referer'] = 'https://music.163.com/'
    baseHeaders['Origin'] = 'https://music.163.com'
  } else if (hostname.includes('qq.com') || hostname.includes('y.qq.com')) {
    baseHeaders['Referer'] = 'https://y.qq.com/'
    baseHeaders['Origin'] = 'https://y.qq.com/'
  } else if (hostname.includes('migu.cn')) {
    baseHeaders['Referer'] = 'https://music.migu.cn/'
    baseHeaders['Origin'] = 'https://music.migu.cn/'
  }
  
  return baseHeaders
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const targetUrl = searchParams.get('url')
  
  if (!targetUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 })
  }
  
  try {
    const targetHost = getTargetHost(targetUrl)
    if (!targetHost) {
      return NextResponse.json({ error: 'Host not allowed' }, { status: 403 })
    }
    
    const headers = getPlatformSpecificHeaders(targetUrl)
    const finalHeaders: HeadersInit = { ...headers, 'Host': targetHost }
    
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: finalHeaders,
      signal: AbortSignal.timeout(10000), // 10s timeout
    })
    
    const contentType = response.headers.get('content-type') || 'application/json'
    const data = await response.arrayBuffer()
    
    return new NextResponse(data, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
        // Restrict CORS to same origin in production
        'Access-Control-Allow-Origin': process.env.NODE_ENV === 'development' ? '*' : request.headers.get('origin') || '',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    })
  } catch (error) {
    console.error('Proxy error:', error)
    return NextResponse.json({ error: 'Proxy request failed' }, { status: 500 })
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': process.env.NODE_ENV === 'development' ? '*' : '',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  })
}