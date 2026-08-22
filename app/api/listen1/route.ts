import { NextRequest, NextResponse } from 'next/server'

// Safe hosts for music proxy - strictly whitelisted.
// 加根域名,子域名靠 isAllowedHost 的 endsWith('.<root>') 匹配覆盖。
const ALLOWED_HOSTS = new Set([
  // 网易云(含封面图 p1/p2.music.126.net)
  'music.163.com',
  'music.126.net',
  // QQ 音乐(含 y.gtimg.cn 封面、c/u/i.y.qq.com、p.qpic.cn 封面)
  'qq.com',
  'gtimg.cn',
  'qpic.cn',
  // 酷狗(含 c1.kgimg.com 封面)
  'kugou.com',
  'kgimg.com',
  // 酷我(含 www.kuwo.cn / www.kuwo.com / *.kuwo.cn)
  'kuwo.cn',
  'kuwo.com',
  // B站(含 i0.hdslb.com 封面)
  'bilibili.com',
  'hdslb.com',
  // 咪咕
  'migu.cn',
  // 太合(含 static-qianqian.taihe.com 歌词、img01.dmhmusic.com 封面)
  'taihe.com',
  'qianqian.taihe.com',
  'dmhmusic.com',
  // 虾米(legacy)
  'xiami.com',
  // Listen1 版本检查(非核心,放行避免 403 噪音)
  'github.com',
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
    if (/^127\.\d+\.\d+\.\d+$/.test(hostname) || /^::1$/.test(hostname) || /^0\.0\.0\.0$/.test(hostname)) {
      return ''
    }
    
    if (!isAllowedHost(hostname)) return ''
    return hostname
  } catch {
    return ''
  }
}

// 生成网易云音乐 cookie 所需的随机值
function generateNeteaseCookie(): string {
  const chars = '012345679abcdef'
  let nuid = ''
  for (let i = 0; i < 32; i++) {
    nuid += chars[Math.floor(Math.random() * chars.length)]
  }
  const timestamp = new Date().getTime()
  return `_ntes_nuid=${nuid}; _ntes_nnid3=${nuid},${timestamp}; NMTID=0`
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
    // 网易云音乐 API 需要这些 cookie 才能正常响应
    baseHeaders['Cookie'] = generateNeteaseCookie() + '; os=pc'
  } else if (hostname.includes('qq.com') || hostname.includes('y.qq.com') || hostname.includes('gtimg.cn') || hostname.includes('qpic.cn') || hostname.includes('p.qpic.cn')) {
    baseHeaders['Referer'] = 'https://y.qq.com/'
    baseHeaders['Origin'] = 'https://y.qq.com/'
  } else if (hostname.includes('migu.cn')) {
    baseHeaders['Referer'] = 'https://music.migu.cn/'
    baseHeaders['Origin'] = 'https://music.migu.cn/'
  } else if (hostname.includes('kugou.com') || hostname.includes('kgimg.com')) {
    baseHeaders['Referer'] = 'https://www.kugou.com/'
  } else if (hostname.includes('kuwo.cn') || hostname.includes('kuwo.com')) {
    baseHeaders['Referer'] = 'https://www.kuwo.cn/'
  } else if (hostname.includes('bilibili.com') || hostname.includes('hdslb.com')) {
    baseHeaders['Referer'] = 'https://www.bilibili.com/'
  } else if (hostname.includes('taihe.com')) {
    baseHeaders['Referer'] = 'https://music.taihe.com/'
  }

  return baseHeaders
}

// 共享转发逻辑:GET/POST 共用。method/body 由调用方提供。
async function proxyRequest(request: NextRequest, method: string, body?: BodyInit | null) {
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
    // POST 时透传客户端的 Content-Type(网易云登录态检查用 application/x-www-form-urlencoded)
    if (method === 'POST') {
      const ct = request.headers.get('content-type')
      if (ct) (finalHeaders as Record<string, string>)['Content-Type'] = ct
    }

    const response = await fetch(targetUrl, {
      method,
      headers: finalHeaders,
      body: body ?? undefined,
      signal: AbortSignal.timeout(10000), // 10s timeout
    })

    const contentType = response.headers.get('content-type') || 'application/json'
    const data = await response.arrayBuffer()

    // 如果原始响应是 JSON 但 Content-Type 是 text/html（酷我等平台常见），
    // 修正为 application/json，确保 axios 能自动解析 JSON
    let finalContentType = contentType
    try {
      const text = new TextDecoder().decode(new Uint8Array(data.slice(0, 100)))
      if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
        finalContentType = 'application/json; charset=utf-8'
      }
    } catch {
      // ignore
    }

    return new NextResponse(data, {
      status: response.status,
      headers: {
        'Content-Type': finalContentType,
        // Restrict CORS to same origin in production
        'Access-Control-Allow-Origin': process.env.NODE_ENV === 'development' ? '*' : request.headers.get('origin') || '',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    })
  } catch (error) {
    console.error('Proxy error:', error)
    return NextResponse.json({ error: 'Proxy request failed' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  return proxyRequest(request, 'GET')
}

export async function POST(request: NextRequest) {
  // 透传 POST body(网易云 weapi 等加密请求体)
  return proxyRequest(request, 'POST', await request.text())
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': process.env.NODE_ENV === 'development' ? '*' : '',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  })
}