import { NextRequest, NextResponse } from 'next/server'

// Safe hosts for music proxy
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
  // Prevent SSRF: only allow known music platforms
  if (ALLOWED_HOSTS.has(hostname)) return true

  // Allow subdomains of known hosts
  for (const allowed of ALLOWED_HOSTS) {
    if (hostname.endsWith('.' + allowed)) return true
  }

  return false
}

function getTargetHost(url: string): string {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname

    if (!isAllowedHost(hostname)) {
      return ''
    }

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
  }

  if (hostname.includes('bilibili.com')) {
    return {
      ...baseHeaders,
      'Referer': 'https://www.bilibili.com/',
      'Origin': 'https://www.bilibili.com',
    }
  }

  if (hostname.includes('163.com') || hostname.includes('music.163.com')) {
    return {
      ...baseHeaders,
      'Referer': 'https://music.163.com/',
      'Origin': 'https://music.163.com',
    }
  }

  if (hostname.includes('qq.com') || hostname.includes('y.qq.com')) {
    return {
      ...baseHeaders,
      'Referer': 'https://y.qq.com/',
      'Origin': 'https://y.qq.com',
    }
  }

  if (hostname.includes('migu.cn')) {
    return {
      ...baseHeaders,
      'Referer': 'https://music.migu.cn/',
      'Origin': 'https://music.migu.cn',
    }
  }

  if (hostname.includes('kugou.com')) {
    return {
      ...baseHeaders,
      'Referer': 'https://www.kugou.com/',
      'Origin': 'https://www.kugou.com',
    }
  }

  if (hostname.includes('kuwo.cn')) {
    return {
      ...baseHeaders,
      'Referer': 'https://www.kuwo.cn/',
      'Origin': 'https://www.kuwo.cn',
    }
  }

  return {
    ...baseHeaders,
    'Referer': urlObj.origin + '/',
  }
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
    })

    const contentType = response.headers.get('content-type') || 'application/json'
    const data = await response.arrayBuffer()

    return new NextResponse(data, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    })
  } catch (error) {
    console.error('Proxy error:', error)
    return NextResponse.json({ error: 'Proxy request failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.text()
    const headers = getPlatformSpecificHeaders(targetUrl)
    const finalHeaders: HeadersInit = {
      ...headers,
      'Host': targetHost,
      'Content-Type': request.headers.get('content-type') || 'application/x-www-form-urlencoded',
    }

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: finalHeaders,
      body,
    })

    const contentType = response.headers.get('content-type') || 'application/json'
    const data = await response.arrayBuffer()

    return new NextResponse(data, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}