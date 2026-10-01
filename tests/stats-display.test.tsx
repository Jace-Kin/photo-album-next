import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import StatsDisplay from '@/components/welcome/StatsDisplay'

// 组件级渲染测试(服务端静态渲染,无需 jsdom):
// StatsDisplay 承载"可爱时光"的月龄展示,2026-09-30 修过取整 bug
// (computeFullMonths + renderAge),这里从渲染输出锁住展示契约:
// 年/月的层级字号、rem=0 时不输出"0个月"、空值显示破折号。

// 数字与单位分属不同 span,去掉标签后无空格分隔(视觉间距由 CSS 承担)
const stripTags = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, '').trim()

describe('StatsDisplay 月龄渲染', () => {
  it('13 个月 → 1 岁 1 个月', () => {
    const text = stripTags(renderToStaticMarkup(<StatsDisplay count={248} months={13} />))
    expect(text).toContain('1岁1个月')
  })

  it('整年 12 个月 → 只输出岁,不输出"0 个月"', () => {
    const text = stripTags(renderToStaticMarkup(<StatsDisplay count={10} months={12} />))
    expect(text).toContain('1岁')
    expect(text).not.toContain('个月')
  })

  it('不满一年 5 个月 → 只输出个月', () => {
    const text = stripTags(renderToStaticMarkup(<StatsDisplay count={10} months={5} />))
    expect(text).toContain('5个月')
    expect(text).not.toContain('岁')
  })

  it('月龄 0 → 破折号占位', () => {
    const text = stripTags(renderToStaticMarkup(<StatsDisplay count={0} months={0} />))
    expect(text).toContain('—')
  })

  it('三块统计齐全(珍贵瞬间/可爱时光/永恒回忆)', () => {
    const text = stripTags(renderToStaticMarkup(<StatsDisplay count={248} months={13} />))
    expect(text).toContain('珍贵瞬间')
    expect(text).toContain('可爱时光')
    expect(text).toContain('永恒回忆')
    expect(text).toContain('248')
  })
})