import { describe, it, expect } from 'vitest'
import { buildFilterScript, SLIDESHOW } from '@/lib/export/slideshow'
import { resolvePerPhoto, estimateDurationSec, DURATION_TIERS } from '@/lib/export/slideshow-config'

// 幻灯片滤镜链契约测试:xfade 的 offset 数学是视频能否正确衔接的关键

describe('buildFilterScript', () => {
  it('单张:无 xfade,直接输出 zoompan', () => {
    const { script, mapLabel, totalSec } = buildFilterScript(1)
    expect(script).toContain('zoompan')
    expect(script).not.toContain('xfade')
    expect(mapLabel).toBe('[v0]')
    expect(totalSec).toBe(SLIDESHOW.PER_PHOTO)
  })

  it('三张:两个 xfade,offset 按 (k+1)*(停留-转场) 递增', () => {
    const { script, mapLabel, totalSec } = buildFilterScript(3)
    const step = SLIDESHOW.PER_PHOTO - SLIDESHOW.FADE // 2.5
    expect(script.match(/xfade/g)).toHaveLength(2)
    expect(script).toContain('offset=2.50')
    expect(script).toContain('offset=5.00')
    expect(mapLabel).toBe('[x2]')
    expect(totalSec).toBeCloseTo(2 * step + SLIDESHOW.PER_PHOTO, 5) // 6.5
  })

  it('转场类型循环取用且链尾标签连续', () => {
    const { script } = buildFilterScript(4)
    expect(script).toContain('transition=fade')
    expect(script).toContain('transition=smoothleft')
    expect(script).toContain('transition=circleopen')
    expect(script).toContain('transition=fade') // 第 4 个循环回 fade
    expect(script).toContain('[x2][v3]xfade')
  })

  it('每个输入都有 zoompan 运动帧', () => {
    const n = 5
    const { script } = buildFilterScript(n)
    expect(script.match(/zoompan/g)).toHaveLength(n)
    expect(script).toContain(`d=${Math.round(SLIDESHOW.PER_PHOTO * SLIDESHOW.FPS)}`)
  })
})

describe('resolvePerPhoto(停留时长分档)', () => {
  it('数量越多单张停留越短:60→3s,120→2.5s,180→2s,250→1.5s', () => {
    expect(resolvePerPhoto(1)).toBe(3.0)
    expect(resolvePerPhoto(60)).toBe(3.0)
    expect(resolvePerPhoto(61)).toBe(2.5)
    expect(resolvePerPhoto(120)).toBe(2.5)
    expect(resolvePerPhoto(121)).toBe(2.0)
    expect(resolvePerPhoto(180)).toBe(2.0)
    expect(resolvePerPhoto(181)).toBe(1.5)
    expect(resolvePerPhoto(250)).toBe(1.5)
  })

  it('各分档总片长都有界(≤6.5 分钟),保证编码时间可控', () => {
    for (const t of DURATION_TIERS) {
      const n = Math.min(t.max, SLIDESHOW.MAX_PHOTOS)
      const total = estimateDurationSec(n, t.sec)
      expect(total).toBeLessThanOrEqual(6.5 * 60)
    }
  })

  it('分档最小停留必须大于转场时长(xfade 数学约束)', () => {
    for (const t of DURATION_TIERS) {
      expect(t.sec).toBeGreaterThan(SLIDESHOW.FADE)
    }
  })

  it('buildFilterScript 接受自定义 cfg:200 张用 1.5s 停留', () => {
    const per = resolvePerPhoto(200)
    const { totalSec, script } = buildFilterScript(200, { ...SLIDESHOW, PER_PHOTO: per })
    expect(script.match(/xfade/g)).toHaveLength(199)
    expect(totalSec).toBeCloseTo(estimateDurationSec(200, per), 5)
  })
})
