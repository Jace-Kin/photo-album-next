import { describe, it, expect } from 'vitest'
import { sanitizeDescription, sanitizeTagNames } from '@/lib/utils/sanitize'

describe('sanitizeDescription (AI 返回入库前校验)', () => {
  it('保留普通中文描述并截断到 200 字', () => {
    expect(sanitizeDescription('宝宝在草地上爬行')).toBe('宝宝在草地上爬行')
    const long = 'a'.repeat(300)
    expect(sanitizeDescription(long)).toBe('a'.repeat(200))
  })

  it('剥离控制字符,防止注入/污染', () => {
    expect(sanitizeDescription('hello\u0000world\u0007')).toBe('helloworld')
    expect(sanitizeDescription('正常\u001F文本\u009F')).toBe('正常文本')
  })

  it('trim + 空内容返回 null', () => {
    expect(sanitizeDescription(null)).toBeNull()
    expect(sanitizeDescription(undefined)).toBeNull()
    expect(sanitizeDescription('   ')).toBeNull()
    expect(sanitizeDescription('')).toBeNull()
  })

  it('非 string 输入安全转 string', () => {
    expect(sanitizeDescription(123 as unknown)).toBe('123')
    expect(sanitizeDescription({ x: 1 } as unknown)).toBe('[object Object]')
  })
})

describe('sanitizeTagNames', () => {
  it('正常标签原样保留,统一 trim', () => {
    expect(sanitizeTagNames([{ name: ' 宝宝 ' }, { name: '草地' }])).toEqual([{ name: '宝宝' }, { name: '草地' }])
  })

  it('剥离控制字符并截断到 20 字', () => {
    expect(sanitizeTagNames([{ name: '狗\u0000狗' }])).toEqual([{ name: '狗狗' }])
    expect(sanitizeTagNames([{ name: 'a'.repeat(25) }])).toEqual([{ name: 'a'.repeat(20) }])
  })

  it('最多 8 个标签(防模型发散灌库)', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ name: 'tag' + i }))
    expect(sanitizeTagNames(many)).toHaveLength(8)
    expect(sanitizeTagNames(many)[7]).toEqual({ name: 'tag7' })
  })

  it('丢弃空名标签', () => {
    expect(sanitizeTagNames([{ name: 'ok' }, { name: '' }, { name: '   ' }, { name: '尾' }])).toEqual([{ name: 'ok' }, { name: '尾' }])
  })

  it('null/undefined 安全返回空数组', () => {
    expect(sanitizeTagNames(null)).toEqual([])
    expect(sanitizeTagNames(undefined)).toEqual([])
    expect(sanitizeTagNames([])).toEqual([])
  })

  it('标签对象缺 name 字段当作空串丢弃', () => {
    expect(sanitizeTagNames([{ name: '保留' }, {} as { name: string }])).toEqual([{ name: '保留' }])
  })
})
