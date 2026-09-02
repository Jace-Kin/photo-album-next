import { describe, it, expect } from 'vitest'
import { computeFullMonths } from '@/lib/utils/growth'

// 满月龄契约:不满一个月不计入(按"日"补齐),首页"可爱时光"以此为准。
// 背景:溪溪 2025-07-26 出生,2026-09-02 时应为 1 岁 1 个月(13 个月),
// 旧实现按月份号直减算出 14 个月(1 岁 2 个月)。

describe('computeFullMonths 完整月计算', () => {
  it('回归:07-26 → 次年 09-02 = 13 个月(不满 14)', () => {
    expect(computeFullMonths(new Date('2025-07-26'), new Date('2026-09-02'))).toBe(13)
  })

  it('恰好满日:07-26 → 次年 08-26 = 13 个月', () => {
    expect(computeFullMonths(new Date('2025-07-26'), new Date('2026-08-26'))).toBe(13)
  })

  it('差一天不满:07-26 → 次年 08-25 = 12 个月', () => {
    expect(computeFullMonths(new Date('2025-07-26'), new Date('2026-08-25'))).toBe(12)
  })

  it('同月内不足一月 = 0', () => {
    expect(computeFullMonths(new Date('2025-07-26'), new Date('2025-08-10'))).toBe(0)
  })

  it('整年:07-26 → 次年 07-26 = 12 个月', () => {
    expect(computeFullMonths(new Date('2025-07-26'), new Date('2026-07-26'))).toBe(12)
  })

  it('end 早于 start = 0(不出现负数)', () => {
    expect(computeFullMonths(new Date('2026-01-01'), new Date('2025-01-01'))).toBe(0)
  })

  it('无效日期 = 0', () => {
    expect(computeFullMonths(new Date('invalid'), new Date('2026-01-01'))).toBe(0)
  })

  it('月末边界:01-31 → 02-28(非闰年 2 月) = 1 个月', () => {
    expect(computeFullMonths(new Date('2025-01-31'), new Date('2025-02-28'))).toBe(0)
    expect(computeFullMonths(new Date('2025-01-31'), new Date('2025-03-28'))).toBe(1)
  })
})
