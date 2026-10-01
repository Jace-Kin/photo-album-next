import { describe, it, expect } from 'vitest'
import path from 'path'
import { webPathToDiskPath, webPathToDiskName } from '@/lib/utils/disk-path'

// web 路径 → 磁盘路径 的唯一判定入口(备份收集/恢复落盘/路径迁移三方共用)。
// 背景:上传与同步按约定用 encodeURI 存 web 路径(URL 安全),凡还原到磁盘
// 必须解码——2026-09-30 修复前备份把中文名照片全部误判"缺失"而漏拍。

describe('webPathToDiskPath', () => {
  const PUBLIC_ROOT = path.resolve(process.cwd(), 'public')

  it('ASCII 路径:原样解析', () => {
    const abs = webPathToDiskPath('/photos/a.jpg')
    expect(abs).toBe(path.join(PUBLIC_ROOT, 'photos', 'a.jpg'))
  })

  it('percent-encoded 中文名:解码还原为磁盘原名(核心回归)', () => {
    const encoded = '/photos/' + encodeURI('微信图片_20260927_2_192.jpg')
    expect(webPathToDiskPath(encoded)).toBe(path.join(PUBLIC_ROOT, 'photos', '微信图片_20260927_2_192.jpg'))
  })

  it('含空格的编码路径:解码还原', () => {
    expect(webPathToDiskPath('/photos/' + encodeURI('my photo 1.jpg'))).toBe(
      path.join(PUBLIC_ROOT, 'photos', 'my photo 1.jpg'),
    )
  })

  it('字面 % 的非法编码:不抛错,按原样解析', () => {
    // decodeURIComponent('100%.jpg') 会抛 URIError,必须优雅降级
    expect(webPathToDiskPath('/photos/100%.jpg')).toBe(path.join(PUBLIC_ROOT, 'photos', '100%.jpg'))
  })

  it('目录穿越被拒绝', () => {
    expect(webPathToDiskPath('/../../secrets.txt')).toBeNull()
    expect(webPathToDiskPath('/photos/../../etc/passwd')).toBeNull()
  })

  it('空/非法输入返回 null', () => {
    expect(webPathToDiskPath(null)).toBeNull()
    expect(webPathToDiskPath('')).toBeNull()
    expect(webPathToDiskPath('/photos/a\0.jpg')).toBeNull()
  })
})

describe('webPathToDiskName', () => {
  it('取解码后的原始文件名(供 ZIP 条目命名)', () => {
    expect(webPathToDiskName('/photos/' + encodeURI('微信图片_x.jpg'))).toBe('微信图片_x.jpg')
    expect(webPathToDiskName('/_motionclips/a.motion.mp4')).toBe('a.motion.mp4')
  })
})