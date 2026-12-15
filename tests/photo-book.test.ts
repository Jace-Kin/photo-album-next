import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import PDFDocument from 'pdfkit'
import sharp from 'sharp'
import {
  computeCoverRect,
  truncateToLines,
  groupByDay,
  resolveChineseFonts,
  generatePhotoBook,
  type BookAsset,
} from '@/lib/export/photo-book'
import type { Photo } from '@/types'

// PDF 成长册排版契约测试

describe('computeCoverRect(cover 裁切)', () => {
  it('横图填竖框:按宽撑满,垂直居中裁切', () => {
    const r = computeCoverRect(2000, 1000, 200, 200)
    expect(r.w).toBe(400) // 200/2000*... scale=max(0.1,0.2)=0.2
    expect(r.h).toBe(200)
    expect(r.y).toBe(0)
  })
  it('竖图填横框:按高撑满,水平方向无裁切余量时居中', () => {
    const r = computeCoverRect(1000, 2000, 200, 100)
    expect(r.w).toBe(200) // scale=max(0.2,0.05)=0.2
    expect(r.h).toBe(400)
    expect(r.x).toBe(0)
  })
})

describe('truncateToLines(描述截断)', () => {
  const measure = (t: string, width: number) => Math.ceil(t.length * 10 / width) // 伪量测:每字符 10pt
  it('不超行数时原样返回', () => {
    expect(truncateToLines('短描述', 500, 4, measure)).toBe('短描述')
  })
  it('超行时截断并加省略号', () => {
    const long = '长'.repeat(400)
    const r = truncateToLines(long, 100, 4, measure)
    expect(r.endsWith('…')).toBe(true)
    expect(r.length).toBeLessThan(long.length)
  })
})

describe('groupByDay(按天聚合)', () => {
  const a = (id: string, dayKey: string): BookAsset =>
    ({
      photo: { id } as never,
      jpeg: Buffer.alloc(0),
      width: 1,
      height: 1,
      dayKey,
      dateLabel: dayKey,
      monthKey: dayKey.slice(0, 7),
    }) as unknown as BookAsset

  it('同日聚合保持顺序,跨日分桶', () => {
    const g = groupByDay([a('1', '2026-08-01'), a('2', '2026-08-01'), a('3', '2026-07-31')])
    expect(g.map((d) => d.dayKey)).toEqual(['2026-08-01', '2026-07-31'])
    expect(g[0].assets.map((x) => x.photo.id)).toEqual(['1', '2'] as never)
  })
})

describe('resolveChineseFonts', () => {
  it('Windows 系统字体目录能解析出可用字体(本机为 Windows)', () => {
    const f = resolveChineseFonts()
    expect(f.regular.length).toBeGreaterThan(0)
  })
})

// ── 真实渲染契约 ──
// 此前本文件只测纯函数,页码/分页这类"渲染出来才知道"的缺陷能一路全绿。
// 2026-10-03 实测产物 233 页里只有 117 页有内容 —— 页脚写在 maxY 之下,
// PDFKit 每写一次页脚就自动 addPage,于是正文全部丢失页码 + 尾部堆 116 张白纸。
// 下面这组用例必须对**真实生成的 PDF 字节**断言。
describe('generatePhotoBook 真实产物结构', () => {
  let dir = ''
  let photos: Photo[] = []

  /** 数 PDF 的页对象(/Type /Page,排除 /Type /Pages) */
  const countPages = (buf: Buffer): number => {
    const s = buf.toString('latin1')
    return (s.match(/\/Type\s*\/Page[^s]/g) || []).length
  }

  /**
   * 拦截 generatePhotoBook 内部对 doc.text 的每次调用。
   * 断言排版文案必须走这条路 —— pdfkit 把中文子集字体按 Identity-H 写成字形 ID,
   * PDF 字节里没有明文,想验证"印了什么字/画在哪"只能看调用。
   */
  const captureTextCalls = async (run: () => Promise<Buffer>) => {
    const calls: Array<{ text: string; x?: number; y?: number }> = []
    type Doc = InstanceType<typeof PDFDocument>
    const original = PDFDocument.prototype.text
    PDFDocument.prototype.text = function (
      this: Doc,
      text: string | number | boolean,
      x?: number,
      y?: number,
      options?: unknown,
    ) {
      calls.push({ text: String(text), x, y })
      return (original as unknown as (...a: unknown[]) => unknown).call(this, text, x, y, options)
    }
    try {
      await run()
    } finally {
      PDFDocument.prototype.text = original
    }
    return calls
  }

  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'photo-book-test-'))
    // 3 张合成图:2 张同月(触发两栏网格)+ 1 张次月(触发跨月章节页)
    const specs: Array<{ name: string; w: number; h: number; date: string; desc: string }> = [
      { name: 'a.jpg', w: 1600, h: 1200, date: '2026-03-02T10:00:00Z', desc: '第一次抬头看世界' },
      { name: 'b.jpg', w: 1200, h: 1600, date: '2026-03-02T11:00:00Z', desc: '' },
      { name: 'c.jpg', w: 1400, h: 1400, date: '2026-04-05T10:00:00Z', desc: '一张很长的描述文字用来验证图注换行与截断不会把版面撑破也不会压到照片上' },
    ]
    photos = []
    for (const [i, sp] of specs.entries()) {
      const file = path.join(dir, sp.name)
      // 合成一张纯色 JPEG(带细微渐变,避免 sharp 对纯常量色有优化差异)
      const raw = Buffer.alloc(sp.w * sp.h * 3)
      for (let p = 0; p < sp.w * sp.h; p++) {
        raw[p * 3] = (i * 60 + p) % 256
        raw[p * 3 + 1] = (p % 251)
        raw[p * 3 + 2] = (i * 90 + (p >> 3)) % 256
      }
      await sharp(raw, { raw: { width: sp.w, height: sp.h, channels: 3 } })
        .jpeg({ quality: 80 })
        .toFile(file)
      photos.push({
        id: `p${i}`, filename: sp.name, path: `/photos/${sp.name}`,
        date: sp.date, exifDate: null, description: sp.desc, order: i,
        isCover: i === 0, type: 'image', livePhotoVideoPath: null, thumbnailPath: null,
      } as unknown as Photo)
    }
  }, 120_000)

  afterAll(async () => {
    if (dir) await fs.rm(dir, { recursive: true, force: true })
  })

  it('页数 = 内容页数,不多出空白填充页', async () => {
    const pdf = await generatePhotoBook(photos, (web) => path.join(dir, path.basename(web)))
    // 封面 1 + 月份章节页 2(3月/4月)+ 按天图文页 2(3月2日/4月5日)+ 结尾页 1 = 6
    // 修复前:6 页内容 + 每写一次页脚多一页 → 11 页,且真实页一个页码都没有
    expect(countPages(pdf)).toBe(6)
  }, 180_000)

  it('页码确实被写到每一张真实内容页上(含结尾页)', async () => {
    // 用 doc.text 调用记录来断言,而不是在 PDF 字节里找字面量:
    // pdfkit 把中文子集字体按 Identity-H 写成字形 ID,字节里根本不存在明文
    const calls = await captureTextCalls(() =>
      generatePhotoBook(photos, (web) => path.join(dir, path.basename(web))),
    )
    // 6 页里除封面外 5 页都要页码 —— 修复前这些页码全落在凭空新增的空白页上
    const footers = calls.filter((c) => /^— \d+ —$/.test(c.text)).map((c) => c.text)
    expect(footers).toEqual(['— 2 —', '— 3 —', '— 4 —', '— 5 —', '— 6 —'])
  }, 180_000)

  it('实况提示行不带无字形的 emoji(等线无 U+1F3AC,渲染出来是整字宽空白)', async () => {
    // 提示行只在"当天只有一张照片"的大图版式里出现,所以要挂在 4/5 那天
    const livePhotos = photos.map((p, i) => ({
      ...p,
      id: `live${i}`,
      livePhotoVideoPath: i === 2 ? p.path : null,
    }))
    const calls = await captureTextCalls(() =>
      generatePhotoBook(livePhotos, (web) => path.join(dir, path.basename(web))),
    )
    expect(calls.some((c) => c.text.includes('含动态画面'))).toBe(true)
    for (const c of calls) {
      expect(c.text).not.toContain('\u{1F3AC}')
    }
  }, 180_000)

  it('封面如实标注被排除的视频数', async () => {
    const calls = await captureTextCalls(() =>
      generatePhotoBook(photos, (web) => path.join(dir, path.basename(web)), { videoCount: 2 }),
    )
    const cover = calls.find((c) => c.text.includes('个瞬间'))
    expect(cover).toBeDefined()
    expect(cover!.text).toContain('2 个视频未入册')
    // 不传 videoCount 时不凭空造这句话
    const plain = await captureTextCalls(() =>
      generatePhotoBook(photos, (web) => path.join(dir, path.basename(web))),
    )
    expect(plain.find((c) => c.text.includes('个瞬间'))!.text).not.toContain('视频未入册')
  }, 180_000)

  it('封面日期区间不会倒挂(按 dayKey 取最早/最晚,不依赖入册顺序)', async () => {
    // 故意让入册顺序与拍摄时间相反:最后一页的拍摄日其实最早
    const reversed = [...photos].reverse()
    const calls = await captureTextCalls(() =>
      generatePhotoBook(reversed, (web) => path.join(dir, path.basename(web))),
    )
    const cover = calls.find((c) => c.text.includes('个瞬间'))!
    const range = cover.text.split('·')[0].trim()
    expect(range).toMatch(/^(\d{4}年\d+月\d+日) — (\d{4}年\d+月\d+日)$/)
    // 左端必须不晚于右端
    expect(range.split(' — ')[0] <= range.split(' — ')[1]).toBe(true)
  }, 180_000)

  it('视频即使混进清单也不会入册(不会再有悬空的播放键分支)', async () => {
    const withVideo: Photo[] = [
      ...photos,
      { ...photos[0], id: 'v0', filename: 'vid.mp4', path: '/photos/vid.mp4', type: 'video' } as unknown as Photo,
    ]
    const pdf = await generatePhotoBook(withVideo, (web) => path.join(dir, path.basename(web)), { videoCount: 0 })
    // 内容页数不变:视频被过滤,不新增页也不新增徽标
    expect(countPages(pdf)).toBe(6)
  }, 180_000)
})
