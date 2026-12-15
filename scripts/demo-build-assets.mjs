#!/usr/bin/env node
/**
 * 把人工/视觉筛选后的候选素材落成 demo 资产：
 *   public/demo/photos/demo-001.jpg ...
 *   public/data/photos.demo.json
 *   public/demo/CREDITS.md
 *
 * 严格只写 demo 专属路径，绝不触碰 public/photos、prisma/dev.db 或真实 photos.json。
 *
 * 用法: node scripts/demo-build-assets.mjs --selection <selection.json> [--public public]
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const SELECTION = getArg('--selection')
const PUBLIC_ROOT = path.resolve(getArg('--public') || 'public')
if (!SELECTION) {
  console.error('用法: node scripts/demo-build-assets.mjs --selection <selection.json> [--public public]')
  process.exit(1)
}

const selection = JSON.parse(await fs.readFile(path.resolve(SELECTION), 'utf8'))
const items = selection.items || []
if (items.length === 0) throw new Error('selection.items 为空')

const photoDir = path.join(PUBLIC_ROOT, 'demo', 'photos')
const dataFile = path.join(PUBLIC_ROOT, 'data', 'photos.demo.json')
const creditsFile = path.join(PUBLIC_ROOT, 'demo', 'CREDITS.md')
await fs.mkdir(photoDir, { recursive: true })

// 只清理 demo 目录里的旧 demo-*.jpg，避免误删其它资源。
for (const name of await fs.readdir(photoDir)) {
  if (/^demo-\d{3}\.jpg$/.test(name)) await fs.rm(path.join(photoDir, name), { force: true })
}

const TAG_RULES = [
  { re: /睡|床|枕/, tag: '午睡' },
  { re: /海|沙滩/, tag: '海边' },
  { re: /草|户外|公园|落叶|阳光/, tag: '户外' },
  { re: /抱|母亲|父亲|亲子|大人|妈妈|爸爸/, tag: '亲子' },
  { re: /笑|开心|欢乐/, tag: '笑容' },
  { re: /手|脚|指/, tag: '小手小脚' },
  { re: /玩|积木|球|泡泡|秋千/, tag: '玩耍' },
  { re: /书|阅读|绘本/, tag: '阅读' },
  { re: /帽|衣|裙|鞋/, tag: '穿搭' },
  { re: /黑白/, tag: '黑白' },
]

function tagsFor(note) {
  const tags = []
  for (const rule of TAG_RULES) {
    if (rule.re.test(note) && !tags.includes(rule.tag)) tags.push(rule.tag)
    if (tags.length >= 3) break
  }
  if (tags.length === 0) tags.push('日常')
  if (!tags.includes('成长') && tags.length < 3) tags.push('成长')
  return tags
}

function cleanNote(note) {
  return String(note || '宝宝的一个日常瞬间')
    .replace(/^画面中(?:有|是)?/, '')
    .replace(/[。.\s]+$/g, '')
    .slice(0, 70)
}

// 日期铺满 0-3 岁，给人一种真实成长时间线的观感。
const start = new Date('2023-12-15T00:00:00Z')
const end = new Date('2026-08-15T00:00:00Z')
const total = items.length
const dates = items.map((_, i) => {
  const t = total === 1 ? 0 : i / (total - 1)
  return new Date(start.getTime() + (end.getTime() - start.getTime()) * t)
})

const photos = []
const credits = []
for (let i = 0; i < items.length; i++) {
  const item = items[i]
  const filename = `demo-${String(i + 1).padStart(3, '0')}.jpg`
  const dest = path.join(photoDir, filename)
  const pipeline = sharp(path.resolve(item.src)).rotate()
  // 保留原始比例，只限制长边，绝不统一裁切。
  const meta = await pipeline.metadata()
  const longEdge = Math.max(meta.width || 0, meta.height || 0)
  if (longEdge > 1600) {
    pipeline.resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
  }
  await pipeline.jpeg({ quality: 82, mozjpeg: true }).toFile(dest)
  const outMeta = await sharp(dest).metadata()
  const width = outMeta.width || meta.width || 960
  const height = outMeta.height || meta.height || 640
  const note = cleanNote(item.note)
  const tags = tagsFor(item.note || '')
  photos.push({
    id: `demo-${String(i + 1).padStart(3, '0')}`,
    filename,
    path: `/demo/photos/${filename}`,
    date: dates[i].toISOString().slice(0, 10),
    exifDate: null,
    description: `示例照片：${note}`,
    order: i + 1,
    isCover: i === 0,
    type: 'image',
    width,
    height,
    tags: tags.map((name, ti) => ({ id: `demo-tag-${i}-${ti}`, name })),
  })
  credits.push({
    filename,
    title: item.title || '',
    creator: item.creator || '',
    license: item.license || '',
    licenseUrl: item.licenseUrl || '',
    landingUrl: item.landingUrl || '',
  })
  if ((i + 1) % 20 === 0 || i === items.length - 1) {
    console.log(`processed ${i + 1}/${items.length}`)
  }
}

await fs.writeFile(dataFile, JSON.stringify(photos, null, 2) + '\n', 'utf8')

let md = '# 演示素材版权清单\n\n'
md += '本目录 `public/demo/photos/` 下的照片仅用于 demo 模式展示，全部来自 StockSnap（CC0 1.0 公有领域贡献）。\n'
md += '真实相册照片不在此目录，也不在 git 仓库中。\n\n'
md += '| 文件 | 原题 | 作者 | 许可证 | 原始页面 |\n'
md += '| --- | --- | --- | --- | --- |\n'
for (const c of credits) {
  const title = String(c.title).replace(/\|/g, '\\|').slice(0, 60)
  const creator = String(c.creator).replace(/\|/g, '\\|').slice(0, 40)
  md += `| ${c.filename} | ${title} | ${creator} | ${c.license} (${c.licenseUrl}) | ${c.landingUrl} |\n`
}
md += '\nCC0 1.0 允许在无署名的情况下使用；此处保留署名与来源仅作透明记录。\n'
await fs.writeFile(creditsFile, md, 'utf8')

console.log(`完成: ${photos.length} 张 -> ${photoDir}`)
console.log(`数据 -> ${dataFile}`)
console.log(`版权清单 -> ${creditsFile}`)
