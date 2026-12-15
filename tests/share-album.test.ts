import { describe, it, expect } from 'vitest'
import {
  escapeHtml,
  renderShareAlbumHtml,
  type AlbumItem,
} from '@/lib/export/share-album'
import {
  MASONRY_LANDSCAPE_COLUMNS,
  MASONRY_PORTRAIT_COLUMNS,
  MASONRY_GAP,
  SPACING_CONTAINER,
  CARD_BASE_HEIGHT,
} from '@/lib/layout-tokens'

// 单文件 HTML 分享相册的纯逻辑契约测试

const item = (id: string, over: Partial<AlbumItem> = {}): AlbumItem => ({
  id,
  dataUri: 'data:image/webp;base64,' + id,
  description: '',
  dateLabel: '2026/8/1',
  ...over,
})

describe('escapeHtml', () => {
  it('转义全部危险字符(描述来自用户输入)', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
    )
  })
})

describe('renderShareAlbumHtml 结构契约', () => {
  const html = renderShareAlbumHtml(
    [item('a', { description: '<script>alert(1)</script>', ratio: 1.4, dateLabel: '2026/8/1' }), item('b')],
    { total: 2, growthMonths: 13, generatedAt: new Date('2026-08-26') },
  )

  it('是完整 HTML 文档且无外部资源引用', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain('</html>')
    // 离线可用:不允许 http(s) 外链资源
    expect(html).not.toMatch(/src=["']https?:\/\//)
    expect(html).not.toMatch(/href=["']https?:\/\//)
  })

  it('用户描述被转义(防注入)', () => {
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('包含照片数据、顶栏与欢迎语打字机', () => {
    expect(html).toContain('data:image/webp;base64,a')
    expect(html).toContain('class="site-title"')
    expect(html).toContain('id="welcome-text"') // 打字机欢迎语
    expect(html).toContain('hero-slide') // 轮播背景
  })

  it('瀑布流排版契约:data-ratio + masonry 容器 + 最短列脚本', () => {
    expect(html).toContain('data-ratio="1.4"')
    expect(html).toContain('class="masonry"')
    expect(html).not.toContain('.grid') // 不再是均匀网格
    // 排版常量由 @/lib/layout-tokens 序列化注入(站内与导出共用同一份表),
    // 不再手工誊抄字面量 —— 誊抄漂移过一次(手机竖屏从 2 列塌成 1 列)
    expect(html).toContain(`var COLS_LANDSCAPE=${JSON.stringify(MASONRY_LANDSCAPE_COLUMNS)};`)
    expect(html).toContain(`var COLS_PORTRAIT=${JSON.stringify(MASONRY_PORTRAIT_COLUMNS)};`)
    expect(html).toContain(`var GAP=${JSON.stringify(MASONRY_GAP)};`)
    expect(html).toContain(`var PAD=${JSON.stringify(SPACING_CONTAINER)};`)
    expect(html).toContain(`var BASE=${JSON.stringify(CARD_BASE_HEIGHT)};`)
    expect(html).toContain("f.style.left=(shortest*(colW+gap))+'px'")
  })

  it('竖屏用独立列数表,不再"横屏减 1"(手机不得塌成单列)', () => {
    // 站内 useMasonryConfig 的口径:竖屏 xs=2。减 1 会让 390px 手机只剩 1 列,
    // 而分享相册的首要场景正是长辈用手机打开
    expect(MASONRY_PORTRAIT_COLUMNS.xs).toBe(2)
    expect(html).not.toContain('cols=Math.max(1,cols-1)')
    expect(html).toContain('var cols=portrait?COLS_PORTRAIT[bp]:COLS_LANDSCAPE[bp];')
  })

  it('导出排版表与站内真源逐档一致(防再次漂移)', () => {
    // 导出 HTML 里序列化的表,必须等于 lib/layout-tokens 的值
    expect(html).toContain(`var GAP=${JSON.stringify(MASONRY_GAP)};`)
    // 站内瀑布流间距 md 及以上统一 8(不是 SPACING_CONFIG.column 的 10~16)
    expect(MASONRY_GAP.lg).toBe(8)
    expect(MASONRY_GAP['3xl']).toBe(8)
  })

  it('卡片为纯图(描述/日期存于 data 属性供灯箱展示)', () => {
    expect(html).toContain('data-desc="宝宝成长记录"')
    expect(html).toContain('data-date="2026/8/1"')
  })

  it('灯箱复刻站内 PhotoModal:描述/日期/计数', () => {
    expect(html).toContain('id="lb-cap"')
    expect(html).toContain('id="lb-date"')
    expect(html).toContain('id="lb-count"')
  })

  it('内嵌站内手写字体(Bellamy-Stevenson 标题 + zqmqw 欢迎语)', () => {
    expect(html).toContain("@font-face { font-family: 'Bellamy Stevenson'")
    expect(html).toContain("@font-face { font-family: 'ZQMQW'")
  })

  it('包含首页:全屏轮播 + 反色大标题 + 统计 + 开启时光之旅', () => {
    expect(html).toContain('id="home"')
    expect(html).toContain("XI XI'S GROWTH JOURNEY")
    expect(html).toContain('mix-blend-mode: difference')
    expect(html).toContain('home-slide') // 首页轮播背景
    expect(html).toContain('id="enter-btn"')
    expect(html).toContain('开启时光之旅')
    expect(html).toContain('珍贵瞬间')
    expect(html).toContain('可爱时光')
    expect(html).toContain('<span class="stat-unit">岁</span>') // 13 个月 = 1 岁 1 个月
  })

  it('首页进入前锁定浏览区(home-open),打字机延后启动', () => {
    expect(html).toContain('body class="home-open"')
    expect(html).toContain('body.home-open #album-root')
    expect(html).toContain('window.__startTyping')
  })
})

describe('"可爱时光"月龄取数', () => {
  // 三个统计块的顺序固定:照片数 / 可爱时光 / ∞ —— 取第 2 个
  const statOf = (months: number) => {
    const out = renderShareAlbumHtml([item('a')], { total: 1, growthMonths: months, generatedAt: new Date() })
      .match(/<div class="home-stat-value">([\s\S]*?)<\/div>/g)!
    return out[1].replace(/<[^>]+>/g, '')
  }

  it('14 个月印成"1岁2个月"(真实月龄必须由全库首张照片决定)', () => {
    expect(statOf(14)).toBe('1岁2个月')
  })

  it('整年时不再补一个"0个月"', () => {
    expect(statOf(12)).toBe('1岁')
    expect(statOf(24)).toBe('2岁')
  })

  it('不满一年只印个月', () => {
    expect(statOf(5)).toBe('5个月')
  })
})
