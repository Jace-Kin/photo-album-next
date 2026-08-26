import { describe, it, expect } from 'vitest'
import { buildFilterScript, SLIDESHOW } from '@/lib/export/slideshow'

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
