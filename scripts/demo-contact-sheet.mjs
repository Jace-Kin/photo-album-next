#!/usr/bin/env node
/**
 * 把候选素材拼成带编号的 5x5 联系表，供视觉模型逐格核验。
 * 用法: node scripts/demo-contact-sheet.mjs --dir <素材目录> --out <输出目录> [--tile 320]
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const SRC = getArg('--dir')
const OUT = getArg('--out')
const TILE = Number(getArg('--tile')) || 320
const COLS = Number(getArg('--cols')) || 5
const ROWS = Number(getArg('--rows')) || 5
if (!SRC || !OUT) {
  console.error('用法: node scripts/demo-contact-sheet.mjs --dir <素材目录> --out <输出目录>')
  process.exit(1)
}
await fs.mkdir(OUT, { recursive: true })

const manifestPath = path.join(SRC, 'manifest.json')
let files
try {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  files = manifest.items.map((x) => x.file)
} catch {
  files = (await fs.readdir(SRC)).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort()
}

const perSheet = COLS * ROWS
const sheets = []
for (let start = 0; start < files.length; start += perSheet) {
  const batch = files.slice(start, start + perSheet)
  const composites = []
  const index = []
  for (let i = 0; i < batch.length; i++) {
    const file = batch[i]
    const col = i % COLS
    const row = Math.floor(i / COLS)
    const left = col * TILE
    const top = row * TILE
    const number = start + i + 1
    index.push({ number, file })
    try {
      const buf = await sharp(path.join(SRC, file))
        .rotate()
        .resize(TILE, TILE, { fit: 'cover', position: 'attention' })
        .jpeg({ quality: 86 })
        .toBuffer()
      composites.push({ input: buf, left, top })
    } catch {
      composites.push({
        input: { create: { width: TILE, height: TILE, channels: 3, background: '#dddddd' } },
        left,
        top,
      })
    }
    const label = `<svg width="${TILE}" height="${TILE}" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="6" width="54" height="36" rx="6" fill="rgba(0,0,0,0.72)"/>
      <text x="14" y="32" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" fill="#ffffff">${number}</text>
    </svg>`
    composites.push({ input: Buffer.from(label), left, top })
  }
  const sheetName = `sheet-${String(sheets.length + 1).padStart(2, '0')}.jpg`
  await sharp({
    create: { width: COLS * TILE, height: ROWS * TILE, channels: 3, background: '#ffffff' },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(path.join(OUT, sheetName))
  sheets.push({ sheet: sheetName, tiles: index })
  console.log(`${sheetName}: ${index.length} tiles (${index[0]?.number}-${index[index.length - 1]?.number})`)
}

await fs.writeFile(
  path.join(OUT, 'sheets.json'),
  JSON.stringify({ tile: TILE, cols: COLS, rows: ROWS, sheets }, null, 2),
  'utf8',
)
console.log(`完成: ${sheets.length} 张联系表 -> ${OUT}`)
