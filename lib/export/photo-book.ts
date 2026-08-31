import PDFDocument from 'pdfkit'
import sharp from 'sharp'
import { existsSync } from 'fs'
import path from 'path'
import type { Photo } from '@/types'

// PDF 成长册排版引擎(方案 C):
// A4 竖版,按"天"聚合图文:单图大版式/多图两栏网格,描述文字随图,月度章节页,
// 封面 + 页脚页码。排版规则:天单位尽量不跨页拆散、留白优先于塞满。
// 中文字体:读系统微软雅黑(无则回退黑体),无需下载字体文件。

const PAGE = { w: 595.28, h: 841.89 }
const MARGIN = { top: 56, bottom: 56, left: 48, right: 48 }
const CONTENT_W = PAGE.w - MARGIN.left - MARGIN.right
const GAP = 10
const CELL_H_CAP = 240 // 两栏网格单图高度上限
const BIG_IMG_H_CAP = 400 // 单图版式高度上限
const CAPTION_MAX_LINES = 4

export interface BookAsset {
  photo: Photo
  jpeg: Buffer
  width: number
  height: number
  dayKey: string
  dateLabel: string
  monthKey: string
}

export interface DayGroup {
  dayKey: string
  dateLabel: string
  monthKey: string
  assets: BookAsset[]
}

/** 中文字体解析:必须单字面 ttf(pdfkit 不支持 .ttc 集合)。
 * 等线(Win10+ 自带)优先,华文细黑兜底;雅黑/宋体是 .ttc 集合不可用。 */
export function resolveChineseFonts(fontDir?: string): { regular: string; bold: string } {
  const dir = fontDir || 'C:\\Windows\\Fonts'
  const candidates: Array<{ reg: string; bold: string }> = [
    { reg: path.join(dir, 'Deng.ttf'), bold: path.join(dir, 'Dengb.ttf') },
    { reg: path.join(dir, 'STXIHEI.TTF'), bold: path.join(dir, 'STXIHEI.TTF') },
  ]
  for (const c of candidates) {
    if (existsSync(c.reg)) {
      return { regular: c.reg, bold: existsSync(c.bold) ? c.bold : c.reg }
    }
  }
  throw new Error('未找到可用中文字体(尝试过 Deng.ttf/STXIHEI.TTF),请确认系统字体目录')
}

/** 等比缩放的 cover 裁切参数:把图填满 w×h 框(居中),配合 clip 使用。 */
export function computeCoverRect(
  imgW: number,
  imgH: number,
  frameW: number,
  frameH: number,
): { x: number; y: number; w: number; h: number } {
  const scale = Math.max(frameW / imgW, frameH / imgH)
  const w = imgW * scale
  const h = imgH * scale
  return { x: (frameW - w) / 2, y: (frameH - h) / 2, w, h }
}

/** 文本按最大行数截断(pdfkit 无原生 maxLines)。 */
export function truncateToLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: (t: string, width: number) => number,
): string {
  if (measure(text, maxWidth) <= maxLines) return text
  let cut = text
  while (cut.length > 1 && measure(cut + '…', maxWidth) > maxLines) {
    cut = cut.slice(0, -Math.max(4, Math.ceil(cut.length / 10)))
  }
  return cut + '…'
}

const fmtDay = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日`

/** 按天分组(输入需已按拍摄时间降序)。 */
export function groupByDay(assets: BookAsset[]): DayGroup[] {
  const map = new Map<string, DayGroup>()
  for (const a of assets) {
    let g = map.get(a.dayKey)
    if (!g) {
      g = { dayKey: a.dayKey, dateLabel: a.dateLabel, monthKey: a.monthKey, assets: [] }
      map.set(a.dayKey, g)
    }
    g.assets.push(a)
  }
  return Array.from(map.values())
}

async function buildAsset(photo: Photo, absPath: string, quality: { w: number; q: number }): Promise<BookAsset> {
  const buf = await sharp(absPath)
    .rotate()
    .resize(quality.w, null, { withoutEnlargement: true })
    .jpeg({ quality: quality.q })
    .toBuffer()
  const meta = await sharp(buf).metadata()
  const d = new Date(photo.exifDate || photo.date)
  const valid = !isNaN(d.getTime())
  // 本地日期(与 fmtDay/月标签一致):UTC 切天会把凌晨照片归错组(会审 P2-6)
  const y = valid ? d.getFullYear() : 0
  const mo = valid ? d.getMonth() + 1 : 0
  const day = valid ? d.getDate() : 0
  return {
    photo,
    jpeg: buf,
    width: meta.width || 1,
    height: meta.height || 1,
    dayKey: valid ? `${y}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}` : 'unknown',
    dateLabel: valid ? fmtDay(d) : '',
    monthKey: valid ? `${y}-${String(mo).padStart(2, '0')}` : 'unknown',
  }
}

/**
 * 生成 PDF 成长册。
 * photos:最终清单(仅静态图,需含 path/livePhotoVideoPath 等);视频只入封面帧并加标记。
 */
export async function generatePhotoBook(
  photos: Photo[],
  absPathOf: (webPath: string) => string,
  opts: { quality?: { w: number; q: number }; title?: string } = {},
): Promise<Buffer> {
  const quality = opts.quality || { w: 1600, q: 80 }
  const title = opts.title || '溪溪成长影集'
  const images = photos.filter((p) => p.type !== 'video')

  // 1. 并行压图(4 并发,同 share-album 管线)
  const assets: (BookAsset & { __seq: number })[] = []
  let cursor = 0
  let failed = 0
  async function worker() {
    while (cursor < images.length) {
      const seq = cursor++
      const p = images[seq]
      try {
        const abs = absPathOf(p.path)
        const a = await buildAsset(p, abs, quality)
        assets.push({ ...a, __seq: seq })
      } catch (e) {
        failed++
        console.warn(`[photo-book] 跳过 ${p.filename}:`, (e as Error).message)
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  assets.sort((a, b) => a.__seq - b.__seq)
  if (assets.length === 0) throw new Error('没有可入册的照片')

  // 2. 组册:按月 -> 按天
  const days = groupByDay(assets)
  const monthMap = new Map<string, { label: string; days: DayGroup[]; count: number }>()
  for (const day of days) {
    let m = monthMap.get(day.monthKey)
    if (!m) {
      const [y, mo] = day.monthKey.split('-')
      m = { label: `${y}年${Number(mo)}月`, days: [], count: 0 }
      monthMap.set(day.monthKey, m)
    }
    m.days.push(day)
    m.count += day.assets.length
  }
  const months = Array.from(monthMap.values())

  // 3. 排版
  const fonts = resolveChineseFonts()
  const doc = new PDFDocument({
    size: 'A4',
    bufferPages: true,
    margins: { top: MARGIN.top, bottom: MARGIN.bottom, left: MARGIN.left, right: MARGIN.right },
    info: { Title: title, Author: '溪溪成长影集' },
  })
  doc.registerFont('cn', fonts.regular)
  doc.registerFont('cn-bold', fonts.bold)
  const chunks: Buffer[] = []
  doc.on('data', (c: Buffer) => chunks.push(c))
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))))

  const bottomY = PAGE.h - MARGIN.bottom

  /** 把图按 cover 裁切画进框 */
  function drawCover(a: BookAsset, x: number, y: number, w: number, h: number) {
    const r = computeCoverRect(a.width, a.height, w, h)
    doc.save()
    doc.rect(x, y, w, h).clip()
    doc.image(a.jpeg, x + r.x, y + r.y, { width: r.w, height: r.h })
    doc.restore()
    doc.rect(x, y, w, h).lineWidth(0.5).strokeColor('#e8e0dd').stroke()
  }

  /** 量取/绘制描述文字,返回实际高度 */
  // 量测辅助:heightOfString 返回点数,truncateToLines 约定行数——
  // 用单字符在极宽容器下的高度求出行高(含 lineGap),换算成行数(会审 P1-2)
  const lineHeightOf = (() => {
    doc.font('cn').fontSize(8.5)
    return doc.heightOfString('测', { width: 10000, lineGap: 1.5 })
  })()
  const measureLines = (t: string, w: number): number => {
    doc.font('cn').fontSize(8.5)
    return doc.heightOfString(t, { width: w, lineGap: 1.5 }) / lineHeightOf
  }

  function captionHeight(text: string, width: number): number {
    if (!text) return 0
    const capped = truncateToLines(text, width, CAPTION_MAX_LINES, measureLines)
    doc.font('cn').fontSize(8.5)
    return doc.heightOfString(capped, { width, lineGap: 1.5 }) + 4
  }
  function drawCaption(text: string, x: number, y: number, width: number): number {
    if (!text) return 0
    doc.font('cn').fontSize(8.5).fillColor('#4a4340')
    const capped = truncateToLines(text, width, CAPTION_MAX_LINES, measureLines)
    doc.text(capped, x, y, { width, lineGap: 1.5 })
    return captionHeight(text, width)
  }

  // ── 封面 ──
  const cover = assets[0]
  const coverH = 470
  drawCover(cover, MARGIN.left, MARGIN.top, CONTENT_W, coverH)
  doc.font('cn-bold').fontSize(26).fillColor('#a84b47')
  doc.text(title, MARGIN.left, MARGIN.top + coverH + 40, { width: CONTENT_W, align: 'center' })
  const first = assets[assets.length - 1]
  const last = assets[0]
  doc.font('cn').fontSize(10).fillColor('#9b8f92')
  doc.text(
    `${first.dateLabel || first.dayKey} — ${last.dateLabel || last.dayKey} · 共 ${assets.length} 个瞬间`,
    MARGIN.left,
    MARGIN.top + coverH + 76,
    { width: CONTENT_W, align: 'center' },
  )

  // ── 月份章节 ──
  for (const month of months) {
    doc.addPage()
    const midY = PAGE.h * 0.38
    doc.font('cn-bold').fontSize(30).fillColor('#a84b47')
    doc.text(month.label, MARGIN.left, midY, { width: CONTENT_W, align: 'center' })
    doc.font('cn').fontSize(11).fillColor('#b9ada0')
    doc.text(`──  ${month.count} 张  ──`, MARGIN.left, midY + 44, { width: CONTENT_W, align: 'center' })
  }

  // ── 按天图文页 ──
  for (const month of months) {
    for (const day of month.days) {
      doc.addPage()
      // 日期小节标题
      doc.font('cn-bold').fontSize(13).fillColor('#7c5553')
      doc.text(`${day.dateLabel}`, MARGIN.left, MARGIN.top)
      let y = MARGIN.top + 26

      const flushPageIfNeeded = (needed: number) => {
        if (y + needed > bottomY) {
          doc.addPage()
          y = MARGIN.top
        }
      }

      if (day.assets.length === 1) {
        // 单图大版式
        const a = day.assets[0]
        const h = Math.min(BIG_IMG_H_CAP, (CONTENT_W * a.height) / a.width)
        flushPageIfNeeded(h + 40)
        drawCover(a, MARGIN.left, y, CONTENT_W, h)
        y += h + 8
        const cap = a.photo.description?.trim() || ''
        const capH = captionHeight(cap, CONTENT_W)
        drawCaption(cap, MARGIN.left, y, CONTENT_W)
        y += capH
        if (a.photo.type === 'video' || a.photo.livePhotoVideoPath) {
          doc.font('cn').fontSize(8).fillColor('#b9ada0')
          doc.text('🎬 含动态画面,请查看原文件', MARGIN.left, y)
          y += 14
        }
        continue
      }

      // 两栏网格
      const cellW = (CONTENT_W - GAP) / 2
      let col = 0
      let rowMaxBottom = y
      for (const a of day.assets) {
        const cap = a.photo.description?.trim() || ''
        const capH = captionHeight(cap, cellW)
        const imgH = Math.min(CELL_H_CAP, (cellW * a.height) / a.width)
        const cellH = imgH + (capH > 0 ? capH + 4 : 0)

        if (y + cellH > bottomY) {
          // 换页时必须重置行状态:rowMaxBottom 残留旧页值会让换页后每页只放一行;
          // 半行跨页(col===1)时列位也归零,避免孤立左列(会审 P1-5)
          doc.addPage()
          y = MARGIN.top
          rowMaxBottom = y
          col = 0
        }
        const x = MARGIN.left + col * (cellW + GAP)
        drawCover(a, x, y, cellW, imgH)
        if (a.photo.livePhotoVideoPath) {
          doc.font('cn').fontSize(7).fillColor('#fff')
          doc.text('实况', x + 5, y + 5)
        }
        drawCaption(cap, x, y + imgH + 4, cellW)
        rowMaxBottom = Math.max(rowMaxBottom, y + cellH)

        col++
        if (col === 2) {
          col = 0
          y = rowMaxBottom + GAP
          rowMaxBottom = y
        }
      }
      if (col === 1) y = rowMaxBottom + GAP
    }
  }

  // ── 页脚(所有页统一:页码居中)──
  const range = doc.bufferedPageRange()
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    doc.font('cn').fontSize(8).fillColor('#c4bab6')
    doc.text(`— ${i + 1} —`, MARGIN.left, PAGE.h - 34, { width: CONTENT_W, align: 'center' })
  }

  doc.end()
  if (failed > 0) console.warn(`[photo-book] 共跳过 ${failed} 张无法读取的照片`)
  return done
}
