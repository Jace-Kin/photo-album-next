import { describe, it, expect } from 'vitest'
import {
  computeCoverRect,
  truncateToLines,
  groupByDay,
  resolveChineseFonts,
  type BookAsset,
} from '@/lib/export/photo-book'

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
