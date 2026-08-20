'use client'

// 封面/图片代理:Listen1 各平台封面 URL 直连会被 CORS/防盗链拦截,
// 统一走 /api/listen1?url= 代理(白名单 host + 平台 Referer 已在后端处理)。
// 非 http(s) 链接(data:/相对路径/空值)原样返回,避免误代理。

export function proxyImg(url?: string): string {
  if (!url) return ''
  // 处理协议相对 URL(//xxx.xxx)，补充 https:
  if (/^\/\//i.test(url)) {
    url = 'https:' + url
  }
  if (!/^https?:\/\//i.test(url)) return url
  return `/api/listen1?url=${encodeURIComponent(url)}`
}

// 平台中文名映射(用于徽章显示)
export const PLATFORM_LABEL: Record<string, string> = {
  netease: '网易云',
  qq: 'QQ音乐',
  kugou: '酷狗',
  kuwo: '酷我',
  bilibili: 'B站',
  migu: '咪咕',
  taihe: '太合',
  xiami: '虾米',
  localmusic: '本地',
}

export function formatTime(sec: number): string {
  if (!sec || sec < 0 || !isFinite(sec)) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
