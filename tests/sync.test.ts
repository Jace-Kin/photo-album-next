import { describe, it, expect } from 'vitest'
import { parseDateFromFilename } from '@/lib/services/sync'

// 数据一致性回归网:同步把磁盘新照片补 DB 行时,date 字段唯一来源就是文件名解析。
// 解析错了会直接打乱影集时间排序、首页统计数据。覆盖两种命名 + 边界。
describe('parseDateFromFilename - 照片同步日期解析', () => {
  it('解析 IMG20251129160416.jpg(连续数字命名)', () => {
    const d = parseDateFromFilename('IMG20251129160416.jpg')
    expect(d).not.toBeNull()
    expect(d!.getFullYear()).toBe(2025)
    expect(d!.getMonth()).toBe(10) // 11 月(0-indexed = 10)
    expect(d!.getDate()).toBe(29)
    expect(d!.getHours()).toBe(16)
    expect(d!.getMinutes()).toBe(4)
    expect(d!.getSeconds()).toBe(16)
  })

  it('解析 IMG_20260217_160652.jpg(下划线分隔命名)', () => {
    const d = parseDateFromFilename('IMG_20260217_160652.jpg')
    expect(d).not.toBeNull()
    expect(d!.getFullYear()).toBe(2026)
    expect(d!.getMonth()).toBe(1) // 2 月
    expect(d!.getDate()).toBe(17)
    expect(d!.getHours()).toBe(16)
    expect(d!.getMinutes()).toBe(6)
  })

  it('无日期串的文件名返回 null(由 mtime 兜底)', () => {
    expect(parseDateFromFilename('SYNC_TEST_FILE.jpg')).toBeNull()
    expect(parseDateFromFilename('photo.jpg')).toBeNull()
  })

  it('非法月份/日期返回 null(防误解析越界数字)', () => {
    expect(parseDateFromFilename('IMG20251301120000.jpg')).toBeNull() // 13 月
    expect(parseDateFromFilename('IMG20250132120000.jpg')).toBeNull() // 32 日
  })

  it('保留 EXIF 角度的文件名(IMG_20260217_160652)也命中', () => {
    const d = parseDateFromFilename('IMG_20260217_160652.jpg')
    expect(d).not.toBeNull()
    expect(d!.getSeconds()).toBe(52)
  })
})
