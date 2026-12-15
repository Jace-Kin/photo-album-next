import PDFDocument from 'pdfkit'
import sharp from 'sharp'
import { existsSync } from 'fs'
import path from 'path'
import type { Photo } from '@/types'

// PDF 成长册排版引擎(方案 C · 设计版):
// A4 竖版。设计语言与站内一致:奶油底 + 酒红主色 + 玫瑰粉装饰 + 细线分隔。
// 结构:全出血封面(大图暗化渐变+白字标题) -> 月份章节页(超大月份数字水印+底部缩略条)
//   -> 按天图文页(日期页眉+两栏等高网格/单图大版式,圆角照片,视频中央播放键)
//   -> 结尾页。页脚页码。
// 中文字体:读系统微软等线(无则回退华文细黑),无需下载字体文件。

const PAGE = { w: 595.28, h: 841.89 }
const MARGIN = { top: 56, bottom: 56, left: 48, right: 48 }
const CONTENT_W = PAGE.w - MARGIN.left - MARGIN.right
const GAP = 12
const CELL_H_CAP = 235 // 两栏网格单图高度上限
const BIG_IMG_H_CAP = 400 // 单图版式高度上限
const CAPTION_MAX_LINES = 4

// 色板(与站内主题一致)
const C = {
  ink: '#3d3532', // 正文
  wine: '#a84b47', // 主色:标题/章节
  rose: '#e8b4b2', // 装饰线
  cream: '#faf7f5', // 章节页底色
  muted: '#9b8f92', // 次要文字
  hairline: '#eadfd9', // 细分隔线
  caption: '#5a4f4c', // 图注
}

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

const fmtDay = (d: Date) => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`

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
 * photos:最终清单,**仅静态图**(需含 path/livePhotoVideoPath 等)。
 * 视频不入册(本函数与调用路由都已按 type != 'video' 过滤,PDF 无法承载动图);
 * 实况照片以"实况"徽标 + 提示行标记,动效本身仍需查看原文件。
 */
export async function generatePhotoBook(
  photos: Photo[],
  absPathOf: (webPath: string) => string,
  opts: { quality?: { w: number; q: number }; title?: string; videoCount?: number } = {},
): Promise<Buffer> {
  const quality = opts.quality || { w: 1600, q: 80 }
  const title = opts.title || '溪溪成长影集'
  // 调用方(路由)已按 type != 'video' 过滤,这里再兜一层,保证册内不会有视频
  const videoCount = opts.videoCount ?? 0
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
  const monthMap = new Map<string, { label: string; monthNum: string; days: DayGroup[]; assets: BookAsset[]; count: number }>()
  for (const day of days) {
    let m = monthMap.get(day.monthKey)
    if (!m) {
      const [y, mo] = day.monthKey.split('-')
      m = { label: `${y}年${Number(mo)}月`, monthNum: mo, days: [], assets: [], count: 0 }
      monthMap.set(day.monthKey, m)
    }
    m.days.push(day)
    m.assets.push(...day.assets)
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

  // ── 绘制工具 ──
  /** 把图按 cover 裁切画进框(可圆角) */
  function drawCover(a: BookAsset, x: number, y: number, w: number, h: number, radius = 0) {
    const r = computeCoverRect(a.width, a.height, w, h)
    doc.save()
    if (radius > 0) doc.roundedRect(x, y, w, h, radius).clip()
    else doc.rect(x, y, w, h).clip()
    doc.image(a.jpeg, x + r.x, y + r.y, { width: r.w, height: r.h })
    doc.restore()
  }

  function hairline(x1: number, y: number, x2: number, color = C.hairline, width = 0.8) {
    doc.save().moveTo(x1, y).lineTo(x2, y).lineWidth(width).strokeColor(color).stroke().restore()
  }

  /** 实况徽标(酒红胶囊) */
  function drawLiveBadge(x: number, y: number) {
    doc.save()
    doc.fillOpacity(0.78).roundedRect(x, y, 34, 15, 7.5).fill(C.wine)
    doc.restore()
    doc.font('cn-bold').fontSize(7.5).fillColor('#ffffff')
    doc.text('实况', x, y + 3.6, { width: 34, align: 'center', lineBreak: false })
  }

  // 量测辅助:heightOfString 返回点数,truncateToLines 约定行数——
  // 用单字符在极宽容器下的高度求出行高(含 lineGap),换算成行数(会审 P1-2)
  const lineHeightOf = (() => {
    doc.font('cn').fontSize(9)
    return doc.heightOfString('测', { width: 10000, lineGap: 2 })
  })()
  const measureLines = (t: string, w: number, size = 9): number => {
    doc.font('cn').fontSize(size)
    return doc.heightOfString(t, { width: w, lineGap: 2 }) / lineHeightOf
  }

  function captionHeight(text: string, width: number, size = 9): number {
    if (!text) return 0
    const capped = truncateToLines(text, width, CAPTION_MAX_LINES, (t, w) => measureLines(t, w, size))
    doc.font('cn').fontSize(size)
    return doc.heightOfString(capped, { width, lineGap: 2 }) + 3
  }
  function drawCaption(text: string, x: number, y: number, width: number, size = 9): number {
    if (!text) return 0
    doc.font('cn').fontSize(size).fillColor(C.caption)
    const capped = truncateToLines(text, width, CAPTION_MAX_LINES, (t, w) => measureLines(t, w, size))
    doc.text(capped, x, y, { width, lineGap: 2 })
    return captionHeight(text, width, size)
  }

  // ════ 封面:全出血大图 + 暗化渐变 + 白字标题 ════
  const cover = assets[0]
  const coverRect = computeCoverRect(cover.width, cover.height, PAGE.w, PAGE.h)
  doc.image(cover.jpeg, coverRect.x, coverRect.y, { width: coverRect.w, height: coverRect.h })
  // 顶部浅、底部深的暗化渐变,保证文字可读(与站内首页 bg-gradient-welcome 同思路)。
  // 标题落在 y≈0.68H,那里原方案只有约 35% 黑度 —— 白字直接压在封面照最亮的人脸上,
  // 实测对比度不足。这里在 0.58 之后明显加深,标题处约 57% 黑度。
  const shade = doc.linearGradient(0, 0, 0, PAGE.h)
  shade.stop(0, '#000000', 0.45).stop(0.35, '#000000', 0.18).stop(0.58, '#000000', 0.52).stop(1, '#000000', 0.72)
  doc.rect(0, 0, PAGE.w, PAGE.h).fill(shade)

  doc.font('cn').fontSize(9).fillColor('#ffffff')
  doc.text('G R O W T H   M E M O R Y   B O O K', 0, 64, { width: PAGE.w, align: 'center', characterSpacing: 2 })
  doc.save().fillOpacity(0.75)
  hairline(PAGE.w / 2 - 26, 86, PAGE.w / 2 + 26, C.rose, 1.2)
  doc.restore()

  const titleY = PAGE.h * 0.68
  doc.save().fillOpacity(0.9)
  hairline(PAGE.w / 2 - 30, titleY - 26, PAGE.w / 2 + 30, C.rose, 1.2)
  doc.restore()
  doc.font('cn-bold').fontSize(32).fillColor('#ffffff')
  doc.text(title, 0, titleY, { width: PAGE.w, align: 'center' })
  // 封面日期区间:按 dayKey(YYYY-MM-DD)显式取最早/最晚,不依赖入册顺序 ——
  // 入册排序键(date)与分组键(exifDate || date)不一致时,原来的"取首尾"会印出
  // "2026年2月1日 — 2026年1月1日"这种倒挂区间
  const byDay = [...assets].sort((a, b) => (a.dayKey < b.dayKey ? -1 : a.dayKey > b.dayKey ? 1 : 0))
  const first = byDay[0]
  const last = byDay[byDay.length - 1]
  doc.font('cn').fontSize(10.5).fillColor('#ffffff')
  // 如实标注被排除的视频数:PDF 无法承载动图,静默少几张最容易被当成丢件
  const videoNote = videoCount > 0 ? ` · 另有 ${videoCount} 个视频未入册` : ''
  doc.text(
    `${first.dateLabel || first.dayKey} — ${last.dateLabel || last.dayKey} · 共 ${assets.length} 个瞬间${videoNote}`,
    0, titleY + 48, { width: PAGE.w, align: 'center' },
  )

  // ════ 月份章节页:奶油底 + 超大月份数字水印 + 底部缩略条 ════
  for (const month of months) {
    doc.addPage()
    doc.rect(0, 0, PAGE.w, PAGE.h).fill(C.cream)

    // 右下超大月份数字水印
    doc.save()
    doc.fillOpacity(0.07)
    doc.font('cn-bold').fontSize(210).fillColor(C.wine)
    doc.text(month.monthNum, 0, PAGE.h - 300, { width: PAGE.w - 20, align: 'right', lineBreak: false })
    doc.restore()

    // 居中章节标题组
    const midY = PAGE.h * 0.36
    doc.font('cn').fontSize(10).fillColor(C.muted)
    doc.text('C H A P T E R', 0, midY - 40, { width: PAGE.w, align: 'center', characterSpacing: 3 })
    doc.font('cn-bold').fontSize(34).fillColor(C.wine)
    doc.text(month.label, 0, midY, { width: PAGE.w, align: 'center' })
    hairline(PAGE.w / 2 - 34, midY + 52, PAGE.w / 2 + 34, C.rose, 1.2)
    const dayCount = month.days.length
    doc.font('cn').fontSize(11).fillColor(C.muted)
    doc.text(`${month.count} 张照片 · ${dayCount} 个日子`, 0, midY + 64, { width: PAGE.w, align: 'center' })

    // 底部缩略条:当月前 6 张,等宽圆角小图
    const thumbs = month.assets.slice(0, 6)
    if (thumbs.length > 0) {
      const th = 74
      const tw = th + 8 // 1:1 方图
      const totalW = thumbs.length * tw + (thumbs.length - 1) * GAP
      let tx = (PAGE.w - totalW) / 2
      const ty = PAGE.h - 150
      for (const a of thumbs) {
        drawCover(a, tx, ty, th + 8, th, 6)
        tx += tw + GAP
      }
    }
  }

  // ════ 按天图文页 ════
  for (const month of months) {
    for (const day of month.days) {
      // 日期页眉:左侧日期 + 右侧张数 + 玫瑰细线。抽成函数以便溢出到续页时重绘 ——
      // 否则续页是一张没有日期的裸页,读者不知道自己在看哪一天。
      const drawDayHeader = () => {
        doc.font('cn-bold').fontSize(15).fillColor(C.wine)
        doc.text(day.dateLabel, MARGIN.left, MARGIN.top, { lineBreak: false })
        const countText = `${day.assets.length} 张`
        doc.font('cn').fontSize(9).fillColor(C.muted)
        const countW = doc.widthOfString(countText)
        doc.text(countText, MARGIN.left + CONTENT_W - countW, MARGIN.top + 5, { lineBreak: false })
        hairline(MARGIN.left, MARGIN.top + 26, MARGIN.left + CONTENT_W, C.rose, 0.9)
      }

      doc.addPage()
      drawDayHeader()
      let y = MARGIN.top + 40

      const flushPageIfNeeded = (needed: number) => {
        if (y + needed > bottomY) {
          doc.addPage()
          drawDayHeader()
          y = MARGIN.top + 40
        }
      }

      // 单图大版式
      if (day.assets.length === 1) {
        const a = day.assets[0]
        const h = Math.min(BIG_IMG_H_CAP, (CONTENT_W * a.height) / a.width)
        const cap = a.photo.description?.trim() || ''
        const capH = cap ? captionHeight(cap, CONTENT_W, 10) : 0
        const isLive = !!a.photo.livePhotoVideoPath
        const blockH = h + 10 + capH + (isLive ? 16 : 0)
        flushPageIfNeeded(blockH + 46)
        // 横图按原比例排在 A4 上只占中上部,下面会空掉一大片(实测约 60%)。
        // 内容块明显不足半页时整体下移做垂直居中,让单图日看起来是"特意排的"
        // 而不是"没排满";偏移量封顶 160pt,免得内容过短时飘到页面正中
        const slack = bottomY - (MARGIN.top + 40) - blockH
        if (slack > 80) y += Math.round(Math.min(slack / 2, 160))
        const imgY = y
        drawCover(a, MARGIN.left, imgY, CONTENT_W, h, 10)
        y += h + 10
        y += drawCaption(cap, MARGIN.left, y, CONTENT_W, 10)
        if (isLive) {
          drawLiveBadge(MARGIN.left + 10, imgY + 10)
          doc.font('cn').fontSize(8.5).fillColor(C.muted)
          // 不带 emoji:内嵌的等线/华文细黑没有 U+1F3AC 字形,pdfkit 又无字体回退,
          // emoji 会渲染成一个整字宽的空白(实测页面上是一段莫名其妙的缩进)
          doc.text('含动态画面,请查看原文件', MARGIN.left, y + 2)
          y += 16
        }
        continue
      }

      // 两栏网格:同一行取最大单元格高度,两图顶对齐,行底整齐(节奏感)
      const cellW = (CONTENT_W - GAP) / 2
      for (let i = 0; i < day.assets.length; i += 2) {
        const pair = day.assets.slice(i, i + 2)
        const cells = pair.map((a) => {
          const cap = a.photo.description?.trim() || ''
          const capH = captionHeight(cap, cellW)
          const imgH = Math.min(CELL_H_CAP, (cellW * a.height) / a.width)
          return { a, cap, capH, imgH, drawH: imgH, cellH: imgH + (capH > 0 ? capH + 4 : 0) }
        })
        const rowH = Math.max(...cells.map((c) => c.cellH))
        // 行底齐平:每格实际绘制高度 = 行高 - 该格图注块高度。矮图被 cover
        // 多裁一点,好过在行下方留一道白边(原实现各格各用各的高度,行底参差)
        for (const c of cells) c.drawH = rowH - (c.capH > 0 ? c.capH + 4 : 0)

        flushPageIfNeeded(rowH)

        for (let j = 0; j < cells.length; j++) {
          const { a, cap, capH, drawH } = cells[j]
          const x = MARGIN.left + j * (cellW + GAP)
          drawCover(a, x, y, cellW, drawH, 8)
          if (a.photo.livePhotoVideoPath) drawLiveBadge(x + 8, y + 8)
          if (capH > 0) drawCaption(cap, x, y + drawH + 5, cellW)
        }
        y += rowH + GAP
      }
    }
  }

  // ════ 结尾页 ════
  doc.addPage()
  doc.rect(0, 0, PAGE.w, PAGE.h).fill(C.cream)
  // 贝塞尔手绘心形水印(系统字体可能缺 ♥ 字形,不依赖字体)
  doc.save()
  doc.translate(PAGE.w / 2, PAGE.h * 0.36)
  doc.scale(130, 130)
  doc.fillOpacity(0.07).fillColor(C.wine)
  doc.path('M 0 0.12 C 0 -0.12 -0.42 -0.12 -0.42 0.08 C -0.42 0.24 -0.12 0.34 0 0.5 C 0.12 0.34 0.42 0.24 0.42 0.08 C 0.42 -0.12 0 -0.12 0 0.12')
  doc.fill()
  doc.restore()
  const endY = PAGE.h * 0.44
  doc.font('cn-bold').fontSize(16).fillColor(C.wine)
  doc.text('每一帧,都是时光写给我们的情书', 0, endY, { width: PAGE.w, align: 'center' })
  hairline(PAGE.w / 2 - 30, endY + 34, PAGE.w / 2 + 30, C.rose, 1.2)
  doc.font('cn').fontSize(10).fillColor(C.muted)
  doc.text(`${title} · 与你同行`, 0, endY + 48, { width: PAGE.w, align: 'center' })

  // ── 页脚(除封面外:页码居中)──
  // 页码画在下边距区(y = 页高-34),但 PDFKit 的 LineWrapper 只要发现 y 或
  // y+行高 越过 maxY(= 页高 - 下边距)就会自动 addPage。写在 maxY 之下,等于
  // 每次写页脚都凭空多出一页 —— 产物变成"正文一个页码都没有 + 尾部一堆空白
  // 页"(2026-10-03 实测 233 页里 116 页是空的)。写之前把当前页下边距临时归零,
  // 让页码落在版心下方的边距区,写完立刻还原。
  const range = doc.bufferedPageRange()
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    const page = doc.page
    const savedBottom = page.margins.bottom
    page.margins.bottom = 0
    doc.font('cn').fontSize(8).fillColor(C.muted)
    doc.text(`— ${i + 1} —`, MARGIN.left, PAGE.h - 34, { width: CONTENT_W, align: 'center' })
    page.margins.bottom = savedBottom
  }

  doc.end()
  if (failed > 0) console.warn(`[photo-book] 共跳过 ${failed} 张无法读取的照片`)
  return done
}
