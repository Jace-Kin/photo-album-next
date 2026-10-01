import { describe, it, expect } from 'vitest'
import { resolveSwipeAction, swipeThresholds, SWIPE_DEAD_ZONE } from '@/components/gallery/swipe'

// 弹层手势判定契约:主轴判定 + 阈值分档(斜滑不误触发、竖屏低阈值)

describe('swipeThresholds 阈值分档', () => {
  it('小屏(竖屏单手)用低阈值', () => {
    expect(swipeThresholds(375)).toEqual({ swipe: 40, close: 80 })
    expect(swipeThresholds(1280)).toEqual({ swipe: 56, close: 120 })
  })
})

describe('resolveSwipeAction 主轴判定', () => {
  const T = { swipe: 56, close: 120 }

  it('垂直主轴下滑超阈值 → 关闭', () => {
    expect(resolveSwipeAction(10, 150, T)).toBe('close')
  })
  it('水平主轴右滑超阈值 → 上一张;左滑 → 下一张', () => {
    expect(resolveSwipeAction(80, 10, T)).toBe('prev')
    expect(resolveSwipeAction(-80, 10, T)).toBe('next')
  })
  it('未过阈值不触发', () => {
    expect(resolveSwipeAction(10, 50, T)).toBeNull()
    expect(resolveSwipeAction(30, 0, T)).toBeNull()
  })
  it('斜滑:垂直分量优先(与原实现一致),水平明显占优才切', () => {
    expect(resolveSwipeAction(150, 150, T)).toBe('close') // 垂直优先,45° 大位移按下滑关闭
    expect(resolveSwipeAction(150, 100, T)).toBe('prev') // 水平明显占优 → 上一张
    expect(resolveSwipeAction(150, 100, { swipe: 200, close: 200 })).toBeNull() // 均未过阈值
  })
  it('向上滑不关闭', () => {
    expect(resolveSwipeAction(0, -150, T)).toBeNull()
  })
  it('死区常量与实现一致(8px)', () => {
    expect(SWIPE_DEAD_ZONE).toBe(8)
  })
})