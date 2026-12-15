#!/usr/bin/env node
/**
 * 拉取 demo 模式使用的 CC0 儿童照片候选素材。
 *
 * 数据源: Openverse API 聚合的 StockSnap（CC0，现代实拍）。
 * 只下载 https://cdn.stocksnap.io/ 的图片；API 元数据与图片 URL 都视为不可信输入，
 * 逐项校验协议、主机、许可证、尺寸与敏感标记。
 *
 * 用法:
 *   node scripts/demo-fetch-assets.mjs --out <新的空目录>
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import sharp from 'sharp'

const API_HOST = 'api.openverse.org'
const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const SOURCE = getArg('--source') || 'stocksnap'
const IMAGE_HOSTS = SOURCE === 'flickr'
  ? new Set(['live.staticflickr.com', ...Array.from({ length: 9 }, (_, i) => `farm${i + 1}.staticflickr.com`)])
  : new Set(['cdn.stocksnap.io'])
const MAX_PER_QUERY_PAGE = 20
const PAGES_PER_QUERY = Number(args[args.indexOf('--pages') + 1]) || 3
const MAX_CANDIDATES = Number(args[args.indexOf('--max') + 1]) || 160
const PORTRAIT_ONLY = args.includes('--portrait-only')
const BABY_ONLY = args.includes('--baby-only')
const EXCLUDE_MANIFEST = (() => {
  const i = args.indexOf('--exclude-manifest')
  return i >= 0 ? args[i + 1] : null
})()
const MIN_SOURCE_EDGE = 600

const QUERIES = [
  'baby',
  'baby child',
  'baby playing',
  'baby portrait',
  'toddler',
  'toddler playing',
  'child',
  'child playing',
  'kid',
  'children',
  'newborn',
  'infant',
  'family baby',
  'cute baby',
]

// 第二遍补竖图/近方图，保证瀑布流里横竖比例都有，而不是清一色 3:2。
const PORTRAIT_QUERIES = [
  'baby portrait',
  'toddler portrait',
  'child portrait',
  'baby face',
  'cute baby',
  'baby girl',
  'baby boy',
  'toddler girl',
  'toddler boy',
  'infant portrait',
  'newborn baby',
  'baby smiling',
  'child face',
  'portrait child',
  'baby standing',
  'toddler standing',
]

// 第三遍：只保留明确是婴儿/学步儿的条目，过滤掉 4 岁以上的 "child/kid"，
// 这批的 A 类命中率明显更高。
const BABY_QUERIES = [
  'baby',
  'newborn',
  'infant',
  'toddler',
  'baby playing',
  'baby portrait',
  'baby girl',
  'baby boy',
  'newborn baby',
  'infant baby',
  'baby smiling',
  'baby crawling',
  'baby sitting',
  'baby outdoors',
  'baby mother',
  'baby father',
  'baby family',
  'baby laughing',
  'baby eating',
  'toddler walking',
  'toddler running',
  'baby beach',
  'baby park',
  'child beach',
  'child outdoors',
  'baby feet',
  'baby hands',
  'baby toes',
  'baby sleeping',
  'baby napping',
  'baby walking',
  'baby first steps',
  'baby crib',
  'baby nursery',
  'baby toys',
  'baby bottle',
  'baby eating',
  'baby legs',
]

const FLICKR_QUERIES = [
  'baby portrait',
  'toddler portrait',
  'baby',
  'toddler',
  'newborn',
  'infant',
  'baby boy',
  'baby girl',
  'child portrait',
  'baby face',
  'family baby',
  'baby playing',
]

const HUMAN_TAGS = new Set([
  'baby', 'babies', 'toddler', 'toddlers', 'child', 'children', 'kid', 'kids',
  'newborn', 'infant', 'infants', 'boy', 'girl', 'family', 'mother', 'father',
  'people', 'person', 'portrait', 'cute', 'adorable', 'childhood', 'little',
])

// 明显不是儿童人像的题材（动物 / 艺术品 / 电器等），标题与标签同时兜底。
const BLOCKED_WORDS = [
  'cow', 'panda', 'dog', 'puppy', 'cat', 'kitten', 'bird', 'tiger', 'elephant',
  'horse', 'monkey', 'zoo', 'animal', 'wildlife', 'statue', 'sculpture',
  'painting', 'drawing', 'illustration', 'cartoon', 'doll', 'teddy', 'phone',
  'smartphone', 'laptop', 'computer', 'car', 'motorcycle', 'food', 'cake',
  'flower', 'plant', 'tree', 'insect', 'fish', 'shark', 'dinosaur',
]

const outIndex = args.indexOf('--out')
const OUT_DIR = outIndex >= 0 ? args[outIndex + 1] : null
if (!OUT_DIR) {
  console.error('用法: node scripts/demo-fetch-assets.mjs --out <新的空目录>')
  process.exit(1)
}
const resolvedOut = path.resolve(OUT_DIR)
await fs.mkdir(resolvedOut, { recursive: false })

function assertSafeUrl(raw, allowedHosts) {
  let u
  try {
    u = new URL(raw)
  } catch {
    throw new Error('非法 URL: ' + raw)
  }
  if (u.protocol !== 'https:') throw new Error('只允许 https: ' + raw)
  if (!allowedHosts.has(u.hostname)) throw new Error('主机不在白名单: ' + u.hostname)
  if (/^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(u.hostname)) {
    throw new Error('拒绝内网/环回地址: ' + u.hostname)
  }
  return u
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchJson(url, attempt = 0) {
  assertSafeUrl(url, new Set([API_HOST]))
  const res = await fetch(url, {
    headers: { 'User-Agent': 'photo-album-next-demo-assets/1.0 (+local build script)' },
    signal: AbortSignal.timeout(30000),
  })
  if (res.status === 429 && attempt < 4) {
    const wait = 4000 * (attempt + 1)
    console.warn(`  限流,${wait}ms 后重试...`)
    await sleep(wait)
    return fetchJson(url, attempt + 1)
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  return res.json()
}

function normalizedTags(item) {
  return (item.tags || []).map((t) => String(t.name || '').toLowerCase())
}

function looksHuman(item) {
  const title = String(item.title || '').toLowerCase()
  const tags = normalizedTags(item)
  const titleHit = /(baby|toddler|infant|newborn|child|children|kid|boy|girl)/.test(title)
  const tagHit = tags.some((t) => HUMAN_TAGS.has(t) || [...HUMAN_TAGS].some((h) => t.includes(h)))
  return titleHit || tagHit
}

function looksBlocked(item) {
  const title = String(item.title || '').toLowerCase()
  const tags = normalizedTags(item)
  const haystack = title + ' ' + tags.join(' ')
  return BLOCKED_WORDS.some((w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(haystack))
}

function isUsable(item) {
  if (!item || item.source !== SOURCE || item.provider !== SOURCE) return false
  if (PORTRAIT_ONLY && item.height <= item.width) return false
  if (SOURCE === 'flickr') {
    // Flickr 只取 CC0：PDM 多为历史照片，画质/时代感与 demo 不符。
    if (item.license !== 'cc0') return false
  } else if (item.license !== 'cc0' && item.license !== 'pdm') {
    return false
  }
  if (item.mature === true) return false
  if (Array.isArray(item.unstable__sensitivity) && item.unstable__sensitivity.length > 0) return false
  if (!item.url || !item.foreign_landing_url) return false
  if (!Number.isFinite(item.width) || !Number.isFinite(item.height)) return false
  if (Math.min(item.width, item.height) < MIN_SOURCE_EDGE) return false
  if (!/\.(jpe?g|png)$/i.test(new URL(item.url).pathname)) return false
  if (looksBlocked(item)) return false
  if (BABY_ONLY) {
    const title = String(item.title || '').toLowerCase()
    const tags = normalizedTags(item)
    const babyWord = /(baby|newborn|infant|toddler)/
    if (!babyWord.test(title) && !tags.some((t) => babyWord.test(t))) return false
  }
  return looksHuman(item)
}

const excluded = new Set()
if (EXCLUDE_MANIFEST) {
  const prev = JSON.parse(await fs.readFile(path.resolve(EXCLUDE_MANIFEST), 'utf8'))
  for (const item of prev.items || []) {
    if (item.landingUrl) excluded.add(item.landingUrl)
  }
  console.log(`已排除上一批 ${excluded.size} 条`)
}

const collected = new Map()
const queryList = SOURCE === 'flickr' ? FLICKR_QUERIES : BABY_ONLY ? BABY_QUERIES : PORTRAIT_ONLY ? PORTRAIT_QUERIES : QUERIES
for (const query of queryList) {
  for (let page = 1; page <= PAGES_PER_QUERY; page++) {
    const url = `https://${API_HOST}/v1/images/?q=${encodeURIComponent(query)}` +
      `&license=cc0,pdm&source=${encodeURIComponent(SOURCE)}&page_size=${MAX_PER_QUERY_PAGE}&page=${page}`
    try {
      const data = await fetchJson(url)
      let added = 0
      for (const item of data.results || []) {
        if (!isUsable(item)) continue
        const key = item.foreign_landing_url || item.url
        if (excluded.has(key)) continue
        if (collected.has(key)) continue
        collected.set(key, item)
        added++
      }
      console.log(`[${query} p${page}] +${added} (累计 ${collected.size})`)
      if (!data.next || page >= (data.page_count || 1)) break
    } catch (e) {
      console.warn(`[${query} p${page}] 跳过: ${e.message}`)
    }
    await sleep(900)
  }
}

const candidates = [...collected.values()]
  .sort((a, b) => String(a.foreign_landing_url).localeCompare(String(b.foreign_landing_url)))
  .slice(0, MAX_CANDIDATES)

const manifest = []
let index = 0
for (const item of candidates) {
  index++
  const file = `cand-${String(index).padStart(3, '0')}.jpg`
  const dest = path.join(resolvedOut, file)
  try {
    const imgUrl = assertSafeUrl(item.url, IMAGE_HOSTS).toString()
    const res = await fetch(imgUrl, {
      headers: { 'User-Agent': 'photo-album-next-demo-assets/1.0 (+local build script)' },
      redirect: 'follow',
      signal: AbortSignal.timeout(45000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    if (res.url) assertSafeUrl(res.url, IMAGE_HOSTS)
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 10_000) throw new Error('文件过小,疑似错误页')
    const meta = await sharp(buf).metadata()
    if (!meta.width || !meta.height) throw new Error('无法读取图片尺寸')
    if (Math.min(meta.width, meta.height) < MIN_SOURCE_EDGE) {
      throw new Error(`实际尺寸过小 ${meta.width}x${meta.height}`)
    }
    await fs.writeFile(dest, buf)
    manifest.push({
      file,
      title: item.title || '',
      creator: item.creator || '',
      creatorUrl: item.creator_url || '',
      license: item.license,
      licenseUrl: item.license_url || '',
      landingUrl: item.foreign_landing_url,
      sourceUrl: imgUrl,
      declaredWidth: item.width,
      declaredHeight: item.height,
      width: meta.width,
      height: meta.height,
      tags: normalizedTags(item),
      attribution: item.attribution || '',
    })
    console.log(`[download ${index}/${candidates.length}] ${meta.width}x${meta.height} ${file}`)
  } catch (e) {
    console.warn(`[download ${index}/${candidates.length}] 跳过 ${file}: ${e.message}`)
    await fs.rm(dest, { force: true }).catch(() => {})
  }
  await sleep(120)
}

await fs.writeFile(
  path.join(resolvedOut, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), count: manifest.length, items: manifest }, null, 2),
  'utf8',
)
console.log(`\n完成: ${manifest.length} 张候选素材 -> ${resolvedOut}`)
