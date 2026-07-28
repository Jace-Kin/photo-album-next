import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

// 深色主题回归网:globals.css 的 dark variant 必须用 :is 而非 :where。
// :where 特异性恒为 0,会让所有 dark: 工具类与同名 base 打平,
// 编辑按钮/卡片底色等深色样式不再稳定生效。这条断言锁住架构性不变性。
describe('深色主题 variant 不变性', () => {
  it('globals.css 的 dark variant 使用 :is 而非 :where', () => {
    const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf-8')
    expect(css).toContain('@custom-variant dark')
    const variantLine = css
      .split(/\r?\n/)
      .find((l) => l.includes('@custom-variant dark'))
    expect(variantLine).toBeDefined()
    expect(variantLine!).toContain(':is(')
    expect(variantLine!).not.toContain(':where(')
  })

  it('edit-mode-btn 深色兜底规则存在(防被误删)', () => {
    const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf-8')
    expect(css).toMatch(/html\.dark \.edit-mode-btn\b/)
    expect(css).toMatch(/\.edit-mode-btn\b/)
  })
})
